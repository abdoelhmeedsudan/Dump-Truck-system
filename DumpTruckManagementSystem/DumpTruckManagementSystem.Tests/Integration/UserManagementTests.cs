using Xunit;
using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Create;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.ResetPassword;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.SetActive;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Update;
using DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Handler;
using DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Query;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace DumpTruckManagementSystem.Tests.Integration
{
    /// <summary>
    /// معالجات إدارة المستخدمين مع UserManager/RoleManager الحقيقيين (إعدادات Identity الافتراضية) على InMemory.
    /// الأدوار المزروعة: Admin, SystemManager, Employee, Driver.
    /// </summary>
    public sealed class UserManagementTests : IDisposable
    {
        private readonly ServiceProvider _sp;
        private readonly IServiceScope _scope;
        private AppDbContext Db => _scope.ServiceProvider.GetRequiredService<AppDbContext>();
        private UserManager<AppUser> Users => _scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        private RoleManager<IdentityRole> Roles => _scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        private const string AdminId = "admin-caller";

        public UserManagementTests()
        {
            var services = new ServiceCollection();
            var dbName = $"users-{Guid.NewGuid()}";
            services.AddLogging();
            services.AddDataProtection();
            services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(dbName)
                .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning)));
            services.AddIdentityCore<AppUser>()
                .AddRoles<IdentityRole>()
                .AddEntityFrameworkStores<AppDbContext>()
                .AddDefaultTokenProviders();
            _sp = services.BuildServiceProvider();
            _scope = _sp.CreateScope();
            Db.Database.EnsureCreated();
        }

        private CreateUserCommandHandler CreateHandler => new(Users, Roles, Db, NullLogger<CreateUserCommandHandler>.Instance);
        private UpdateUserCommandHandler UpdateHandler => new(Users, Roles, Db, NullLogger<UpdateUserCommandHandler>.Instance);
        private ResetUserPasswordCommandHandler ResetHandler => new(Users, NullLogger<ResetUserPasswordCommandHandler>.Instance);
        private SetUserActiveCommandHandler ActiveHandler => new(Users, Db, NullLogger<SetUserActiveCommandHandler>.Instance);

        private static CreateUserDto NewUser(string userName = "ahmed", string email = "ahmed@test.com", params string[] roles) => new()
        {
            FullName = " أحمد علي ",
            UserName = userName,
            Email = email,
            PhoneNumber = "",
            Password = "Abc@123",
            ConfirmPassword = "Abc@123",
            Roles = roles.Length == 0 ? new List<string> { "employee" } : roles.ToList()
        };

        private async Task<UserDto> Create(string userName = "ahmed", string email = "ahmed@test.com", params string[] roles)
            => (await CreateHandler.Handle(new CreateUserCommand(Guid.Empty, NewUser(userName, email, roles)), default)).Data!;

        [Fact]
        public async Task Create_saves_user_with_trimmed_data_and_canonical_roles()
        {
            var dto = await Create();

            Assert.Equal("أحمد علي", dto.FullName);
            Assert.Null(dto.PhoneNumber);
            Assert.Equal(new[] { "Employee" }, dto.Roles); // case normalized to the stored role name
            Assert.True(dto.IsActive);
            var user = await Users.FindByNameAsync("ahmed");
            Assert.True(await Users.CheckPasswordAsync(user!, "Abc@123"));
        }

        [Fact]
        public async Task Create_rejects_unknown_role_duplicate_username_and_duplicate_email()
        {
            await Create();

            var unknownRole = await Assert.ThrowsAsync<BusinessRuleException>(() => Create("other", "o@test.com", "Boss"));
            Assert.Contains("غير موجود", unknownRole.Message);

            var dupName = await Assert.ThrowsAsync<BusinessRuleException>(() => Create("AHMED", "x@test.com"));
            Assert.Contains("اسم المستخدم مستخدم من قبل", dupName.Message);

            var dupEmail = await Assert.ThrowsAsync<BusinessRuleException>(() => Create("another", "ahmed@test.com"));
            Assert.Contains("البريد الإلكتروني مستخدم من قبل", dupEmail.Message);
        }

        [Fact]
        public async Task Create_translates_identity_errors_to_arabic()
        {
            var badName = NewUser("محمد");
            var ex = await Assert.ThrowsAsync<BusinessRuleException>(() => CreateHandler.Handle(new CreateUserCommand(Guid.Empty, badName), default));
            Assert.Contains("أحرف إنجليزية", ex.Message);

            var bad = NewUser("weak");
            bad.Password = bad.ConfirmPassword = "abcdef";
            ex = await Assert.ThrowsAsync<BusinessRuleException>(() => CreateHandler.Handle(new CreateUserCommand(Guid.Empty, bad), default));
            Assert.Contains("رمز", ex.Message);
            Assert.Contains("حرف إنجليزي كبير", ex.Message);
            Assert.Null(await Users.FindByEmailAsync(bad.Email)); // nothing saved
        }

        [Fact]
        public async Task Update_changes_profile_and_replaces_roles()
        {
            var created = await Create();

            var updated = (await UpdateHandler.Handle(new UpdateUserCommand(Guid.Empty, new UpdateUserDto
            {
                Id = created.Id,
                FullName = "أحمد محمد",
                UserName = "ahmed2",
                Email = "a2@test.com",
                PhoneNumber = "0912345678",
                Roles = new List<string> { "SystemManager", "Admin" }
            }), default)).Data!;

            Assert.Equal("ahmed2", updated.UserName);
            Assert.Equal("0912345678", updated.PhoneNumber);
            Assert.Equal(new[] { "Admin", "SystemManager" }, updated.Roles);
            Assert.NotNull(await Users.FindByNameAsync("AHMED2")); // normalized name updated
        }

        [Fact]
        public async Task Update_requires_at_least_one_role_and_existing_user()
        {
            var created = await Create();
            await Assert.ThrowsAsync<BusinessRuleException>(() => UpdateHandler.Handle(new UpdateUserCommand(Guid.Empty, new UpdateUserDto
            {
                Id = created.Id, FullName = "x", UserName = "ahmed", Email = "ahmed@test.com", Roles = new()
            }), default));
            await Assert.ThrowsAsync<NotFoundException>(() => UpdateHandler.Handle(new UpdateUserCommand(Guid.Empty, new UpdateUserDto
            {
                Id = "missing", FullName = "x", UserName = "x", Email = "x@test.com", Roles = new() { "Admin" }
            }), default));
        }

        [Fact]
        public async Task Reset_password_sets_new_password_without_old_one()
        {
            var created = await Create();

            await ResetHandler.Handle(new ResetUserPasswordCommand(AdminId, created.Id,
                new ResetUserPasswordDto { NewPassword = "New#Pass9", ConfirmNewPassword = "New#Pass9" }), default);

            var user = await Users.FindByIdAsync(created.Id);
            Assert.True(await Users.CheckPasswordAsync(user!, "New#Pass9"));
            Assert.False(await Users.CheckPasswordAsync(user!, "Abc@123"));
        }

        [Fact]
        public async Task Reset_password_rejects_weak_password_and_own_account()
        {
            var created = await Create();

            var weak = await Assert.ThrowsAsync<BusinessRuleException>(() => ResetHandler.Handle(new ResetUserPasswordCommand(AdminId, created.Id,
                new ResetUserPasswordDto { NewPassword = "abcdef", ConfirmNewPassword = "abcdef" }), default));
            Assert.Contains("حرف إنجليزي كبير", weak.Message);
            Assert.True(await Users.CheckPasswordAsync((await Users.FindByIdAsync(created.Id))!, "Abc@123")); // unchanged

            await Assert.ThrowsAsync<BusinessRuleException>(() => ResetHandler.Handle(new ResetUserPasswordCommand(created.Id, created.Id,
                new ResetUserPasswordDto { NewPassword = "New#Pass9", ConfirmNewPassword = "New#Pass9" }), default));
        }

        [Fact]
        public async Task Deactivate_locks_out_user_and_activate_restores_access()
        {
            var created = await Create();

            var off = (await ActiveHandler.Handle(new SetUserActiveCommand(AdminId, created.Id, false), default)).Data!;
            Assert.False(off.IsActive);
            Assert.True(await Users.IsLockedOutAsync((await Users.FindByIdAsync(created.Id))!));

            var on = (await ActiveHandler.Handle(new SetUserActiveCommand(AdminId, created.Id, true), default)).Data!;
            Assert.True(on.IsActive);
            Assert.False(await Users.IsLockedOutAsync((await Users.FindByIdAsync(created.Id))!));
        }

        [Fact]
        public async Task Deactivate_works_for_legacy_user_without_lockout_enabled_but_not_for_self()
        {
            var legacy = new AppUser { UserName = "old", Email = "old@test.com", FullName = "قديم", LockoutEnabled = false };
            await Users.CreateAsync(legacy, "Abc@123");

            await ActiveHandler.Handle(new SetUserActiveCommand(AdminId, legacy.Id, false), default);
            Assert.True(await Users.IsLockedOutAsync((await Users.FindByIdAsync(legacy.Id))!));

            await Assert.ThrowsAsync<BusinessRuleException>(() => ActiveHandler.Handle(new SetUserActiveCommand(legacy.Id, legacy.Id, false), default));
        }

        [Fact]
        public async Task List_filters_by_search_role_and_status_and_includes_roles()
        {
            var a = await Create("ahmed", "ahmed@test.com", "Employee");
            await Create("sara", "sara@test.com", "Admin");
            await ActiveHandler.Handle(new SetUserActiveCommand(AdminId, a.Id, false), default);
            var handler = new GetAllUserQueryHandler(Db);

            var bySearch = (await handler.Handle(new GetAllUserQuery(new UserParamDto { SearchTerm = "sara@" }), default)).Data!;
            Assert.Equal("sara", Assert.Single(bySearch.Items).UserName);

            var byRole = (await handler.Handle(new GetAllUserQuery(new UserParamDto { Role = "admin" }), default)).Data!;
            Assert.Equal(new[] { "Admin" }, Assert.Single(byRole.Items).Roles);

            var inactive = (await handler.Handle(new GetAllUserQuery(new UserParamDto { IsActive = false }), default)).Data!;
            Assert.Equal("ahmed", Assert.Single(inactive.Items).UserName);

            // seeded Admin user (no full name) + ahmed + sara
            var all = (await handler.Handle(new GetAllUserQuery(new UserParamDto()), default)).Data!;
            Assert.Equal(3, all.TotalCount);
        }

        [Fact]
        public async Task Roles_query_returns_seeded_roles()
        {
            var roles = (await new GetRolesQueryHandler(Db).Handle(new GetRolesQuery(), default)).Data!;
            Assert.Equal(new[] { "Admin", "Driver", "Employee", "SystemManager" }, roles);
        }

        public void Dispose()
        {
            _scope.Dispose();
            _sp.Dispose();
        }
    }
}
