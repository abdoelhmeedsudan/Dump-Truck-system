using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Create;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.ResetPassword;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.SetActive;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Update;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Commands
{
    public class CreateUserCommandHandler : IRequestHandler<CreateUserCommand, Response<UserDto>>
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly AppDbContext _context;
        private readonly ILogger<CreateUserCommandHandler> _logger;

        public CreateUserCommandHandler(UserManager<AppUser> userManager, RoleManager<IdentityRole> roleManager,
            AppDbContext context, ILogger<CreateUserCommandHandler> logger)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _context = context;
            _logger = logger;
        }

        public async Task<Response<UserDto>> Handle(CreateUserCommand request, CancellationToken cancellationToken)
        {
            var body = request.body;
            var roles = await UserManagement.ValidateRolesAsync(_roleManager, body.Roles, cancellationToken);
            var email = body.Email.Trim();
            await UserManagement.EnsureEmailIsFreeAsync(_userManager, email, null);

            var user = new AppUser
            {
                FullName = body.FullName.Trim(),
                UserName = body.UserName.Trim(),
                Email = email,
                PhoneNumber = string.IsNullOrWhiteSpace(body.PhoneNumber) ? null : body.PhoneNumber.Trim(),
                EmailConfirmed = true,
                LockoutEnabled = true
            };

            UserManagement.EnsureSucceeded(await _userManager.CreateAsync(user, body.Password), "تعذّر إنشاء المستخدم");
            UserManagement.EnsureSucceeded(await _userManager.AddToRolesAsync(user, roles), "تم إنشاء المستخدم لكن تعذّر تعيين الأدوار");

            _logger.LogInformation("User {UserName} ({NewUserId}) created by {ByUserId} with roles {Roles}",
                user.UserName, user.Id, request.userId, string.Join(",", roles));

            return new Response<UserDto>
            {
                Data = await UserManagement.LoadDtoAsync(_context, user.Id, cancellationToken),
                Succeeded = true,
                Message = "تم إنشاء المستخدم بنجاح",
                HttpStatusCode = HttpStatusCode.Created
            };
        }
    }

    public class UpdateUserCommandHandler : IRequestHandler<UpdateUserCommand, Response<UserDto>>
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly AppDbContext _context;
        private readonly ILogger<UpdateUserCommandHandler> _logger;

        public UpdateUserCommandHandler(UserManager<AppUser> userManager, RoleManager<IdentityRole> roleManager,
            AppDbContext context, ILogger<UpdateUserCommandHandler> logger)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _context = context;
            _logger = logger;
        }

        public async Task<Response<UserDto>> Handle(UpdateUserCommand request, CancellationToken cancellationToken)
        {
            var body = request.body;
            var user = await UserManagement.FindOrThrowAsync(_userManager, body.Id);
            var roles = await UserManagement.ValidateRolesAsync(_roleManager, body.Roles, cancellationToken);
            var email = body.Email.Trim();
            await UserManagement.EnsureEmailIsFreeAsync(_userManager, email, user.Id);

            user.FullName = body.FullName.Trim();
            user.UserName = body.UserName.Trim();
            user.Email = email;
            user.PhoneNumber = string.IsNullOrWhiteSpace(body.PhoneNumber) ? null : body.PhoneNumber.Trim();

            // UpdateAsync يتحقق من صحة/تكرار اسم المستخدم ويحدّث الحقول الموحّدة (Normalized)
            UserManagement.EnsureSucceeded(await _userManager.UpdateAsync(user), "تعذّر حفظ بيانات المستخدم");

            var current = await _userManager.GetRolesAsync(user);
            var toRemove = current.Where(r => !roles.Contains(r, StringComparer.OrdinalIgnoreCase)).ToList();
            var toAdd = roles.Where(r => !current.Contains(r, StringComparer.OrdinalIgnoreCase)).ToList();
            if (toRemove.Count > 0)
                UserManagement.EnsureSucceeded(await _userManager.RemoveFromRolesAsync(user, toRemove), "تعذّر تحديث الأدوار");
            if (toAdd.Count > 0)
                UserManagement.EnsureSucceeded(await _userManager.AddToRolesAsync(user, toAdd), "تعذّر تحديث الأدوار");

            _logger.LogInformation("User {UserId} updated by {ByUserId}; roles +[{Added}] -[{Removed}]",
                user.Id, request.userId, string.Join(",", toAdd), string.Join(",", toRemove));

            return new Response<UserDto>
            {
                Data = await UserManagement.LoadDtoAsync(_context, user.Id, cancellationToken),
                Succeeded = true,
                Message = "تم حفظ التعديلات",
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }

    public class ResetUserPasswordCommandHandler : IRequestHandler<ResetUserPasswordCommand, Response<bool>>
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly ILogger<ResetUserPasswordCommandHandler> _logger;

        public ResetUserPasswordCommandHandler(UserManager<AppUser> userManager, ILogger<ResetUserPasswordCommandHandler> logger)
        {
            _userManager = userManager;
            _logger = logger;
        }

        public async Task<Response<bool>> Handle(ResetUserPasswordCommand request, CancellationToken cancellationToken)
        {
            if (request.id == request.currentUserId)
                throw new BusinessRuleException("لتغيير كلمة مرورك استخدم صفحة «تغيير كلمة المرور» من قائمة حسابك");

            var user = await UserManagement.FindOrThrowAsync(_userManager, request.id);

            // رمز إعادة التعيين يُولَّد ويُستهلك مباشرة على الخادم: المدير لا يحتاج كلمة المرور القديمة.
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            UserManagement.EnsureSucceeded(
                await _userManager.ResetPasswordAsync(user, token, request.body.NewPassword),
                "تعذّر إعادة تعيين كلمة المرور");

            await _userManager.ResetAccessFailedCountAsync(user);

            // لا نسجل كلمة المرور إطلاقاً
            _logger.LogInformation("Password of user {UserId} reset by {ByUserId}", user.Id, request.currentUserId);

            return new Response<bool>
            {
                Data = true,
                Succeeded = true,
                Message = "تم إعادة تعيين كلمة المرور بنجاح",
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }

    public class SetUserActiveCommandHandler : IRequestHandler<SetUserActiveCommand, Response<UserDto>>
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly AppDbContext _context;
        private readonly ILogger<SetUserActiveCommandHandler> _logger;

        public SetUserActiveCommandHandler(UserManager<AppUser> userManager, AppDbContext context, ILogger<SetUserActiveCommandHandler> logger)
        {
            _userManager = userManager;
            _context = context;
            _logger = logger;
        }

        public async Task<Response<UserDto>> Handle(SetUserActiveCommand request, CancellationToken cancellationToken)
        {
            if (!request.isActive && request.id == request.currentUserId)
                throw new BusinessRuleException("لا يمكنك إيقاف حسابك الحالي");

            var user = await UserManagement.FindOrThrowAsync(_userManager, request.id);

            if (request.isActive)
            {
                UserManagement.EnsureSucceeded(await _userManager.SetLockoutEndDateAsync(user, null), "تعذّر تفعيل الحساب");
                await _userManager.ResetAccessFailedCountAsync(user);
            }
            else
            {
                // المستخدمون القدامى قد يكون LockoutEnabled = false لديهم، فنفعّله أولاً
                if (!user.LockoutEnabled)
                    UserManagement.EnsureSucceeded(await _userManager.SetLockoutEnabledAsync(user, true), "تعذّر إيقاف الحساب");
                UserManagement.EnsureSucceeded(await _userManager.SetLockoutEndDateAsync(user, UserManagement.DeactivatedUntil), "تعذّر إيقاف الحساب");
                // يبطل أي جلسات تعتمد على SecurityStamp
                await _userManager.UpdateSecurityStampAsync(user);
            }

            _logger.LogInformation("User {UserId} {Action} by {ByUserId}", user.Id, request.isActive ? "activated" : "deactivated", request.currentUserId);

            return new Response<UserDto>
            {
                Data = await UserManagement.LoadDtoAsync(_context, user.Id, cancellationToken),
                Succeeded = true,
                Message = request.isActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب",
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
