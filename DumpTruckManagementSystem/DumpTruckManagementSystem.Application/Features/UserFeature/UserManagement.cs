using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace DumpTruckManagementSystem.Application.Features.UserFeature
{
    /// <summary>
    /// أدوات مشتركة لمعالجات إدارة المستخدمين: ترجمة أخطاء Identity، التحقق من الأدوار، وقراءة المستخدم مع أدواره.
    /// </summary>
    public static class UserManagement
    {
        /// <summary>إيقاف الحساب = قفل دائم (Lockout) حتى يُعاد تفعيله، دون حذف المستخدم أو سجلاته.</summary>
        public static readonly DateTimeOffset DeactivatedUntil = DateTimeOffset.MaxValue;

        public static string Translate(IdentityError error) => error.Code switch
        {
            "DuplicateUserName" => "اسم المستخدم مستخدم من قبل",
            "DuplicateEmail" => "البريد الإلكتروني مستخدم من قبل",
            "InvalidUserName" => "اسم المستخدم يجب أن يحتوي على أحرف إنجليزية وأرقام فقط (ويُسمح بـ - . _ @ +)",
            "InvalidEmail" => "البريد الإلكتروني غير صحيح",
            "PasswordTooShort" => "كلمة المرور قصيرة جداً (6 أحرف على الأقل)",
            "PasswordRequiresNonAlphanumeric" => "كلمة المرور يجب أن تحتوي على رمز مثل ! @ # $",
            "PasswordRequiresDigit" => "كلمة المرور يجب أن تحتوي على رقم",
            "PasswordRequiresLower" => "كلمة المرور يجب أن تحتوي على حرف إنجليزي صغير",
            "PasswordRequiresUpper" => "كلمة المرور يجب أن تحتوي على حرف إنجليزي كبير",
            "PasswordRequiresUniqueChars" => "كلمة المرور يجب أن تحتوي على أحرف مختلفة أكثر",
            "UserAlreadyInRole" => "المستخدم لديه هذا الدور بالفعل",
            "InvalidToken" => "انتهت صلاحية طلب إعادة التعيين، حاول مرة أخرى",
            _ => error.Description
        };

        /// <summary>يرمي BusinessRuleException (400) برسالة عربية إذا فشلت عملية Identity.</summary>
        public static void EnsureSucceeded(IdentityResult result, string action)
        {
            if (result.Succeeded) return;
            var details = string.Join("، ", result.Errors.Select(Translate).Distinct());
            throw new BusinessRuleException($"{action}: {details}");
        }

        /// <summary>يتأكد أن كل الأدوار المطلوبة موجودة، ويعيدها بالأسماء المعتمدة (حالة الأحرف كما في قاعدة البيانات).</summary>
        public static async Task<List<string>> ValidateRolesAsync(RoleManager<IdentityRole> roleManager, IEnumerable<string>? requested, CancellationToken ct)
        {
            var wanted = (requested ?? Enumerable.Empty<string>())
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(r => r.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (wanted.Count == 0)
                throw new BusinessRuleException("اختر دوراً واحداً على الأقل");

            var existing = await roleManager.Roles.Select(r => r.Name!).ToListAsync(ct);
            var result = new List<string>();
            foreach (var role in wanted)
            {
                var match = existing.FirstOrDefault(e => string.Equals(e, role, StringComparison.OrdinalIgnoreCase));
                if (match == null)
                    throw new BusinessRuleException($"الدور «{role}» غير موجود");
                result.Add(match);
            }
            return result;
        }

        /// <summary>البريد غير مفروض فريداً في إعدادات Identity، فنتحقق منه هنا كما يفعل التسجيل.</summary>
        public static async Task EnsureEmailIsFreeAsync(UserManager<AppUser> userManager, string email, string? exceptUserId)
        {
            var other = await userManager.FindByEmailAsync(email);
            if (other != null && other.Id != exceptUserId)
                throw new BusinessRuleException("البريد الإلكتروني مستخدم من قبل");
        }

        public static async Task<AppUser> FindOrThrowAsync(UserManager<AppUser> userManager, string id)
        {
            var user = string.IsNullOrWhiteSpace(id) ? null : await userManager.FindByIdAsync(id);
            return user ?? throw new NotFoundException("المستخدم غير موجود");
        }

        /// <summary>استعلام المستخدمين مع أدوارهم (يُترجم إلى SQL واحد).</summary>
        public static IQueryable<UserDto> ProjectUsers(AppDbContext context, IQueryable<AppUser> users)
        {
            var now = DateTimeOffset.UtcNow;
            return users.Select(u => new UserDto
            {
                Id = u.Id,
                FullName = u.FullName ?? string.Empty,
                UserName = u.UserName ?? string.Empty,
                Email = u.Email,
                PhoneNumber = u.PhoneNumber,
                IsActive = u.LockoutEnd == null || u.LockoutEnd <= now,
                Roles = context.UserRoles
                    .Where(ur => ur.UserId == u.Id)
                    .Join(context.Roles, ur => ur.RoleId, r => r.Id, (ur, r) => r.Name!)
                    .OrderBy(n => n)
                    .ToList()
            });
        }

        public static async Task<UserDto> LoadDtoAsync(AppDbContext context, string id, CancellationToken ct)
        {
            var dto = await ProjectUsers(context, context.Users.AsNoTracking().Where(u => u.Id == id))
                .FirstOrDefaultAsync(ct);
            return dto ?? throw new NotFoundException("المستخدم غير موجود");
        }
    }
}
