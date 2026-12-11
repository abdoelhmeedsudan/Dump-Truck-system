using DumpTruckManagementSystem.Shared.Wrappers;
using System.ComponentModel.DataAnnotations;

namespace DumpTruckManagementSystem.Application.Dtos.UserDtos
{
    /// <summary>
    /// بيانات المستخدم كما تظهر في شاشة إدارة المستخدمين
    /// </summary>
    public class UserDto
    {
        public string Id { get; set; } = default!;
        public string FullName { get; set; } = string.Empty;
        public string UserName { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }
        public List<string> Roles { get; set; } = new();

        /// <summary>الحساب الموقوف لا يستطيع تسجيل الدخول (يُنفَّذ عبر Lockout في Identity)</summary>
        public bool IsActive { get; set; }
    }

    public class UserParamDto : PaginationParamsDto
    {
        /// <summary>بحث في الاسم الكامل، اسم المستخدم، البريد، الجوال</summary>
        public string? SearchTerm { get; set; }

        /// <summary>تصفية حسب الدور (اسم الدور)</summary>
        public string? Role { get; set; }

        public bool? IsActive { get; set; }
    }

    public class CreateUserDto
    {
        [Required(ErrorMessage = "الاسم الكامل مطلوب")]
        [MaxLength(100, ErrorMessage = "الاسم الكامل يجب ألا يتجاوز 100 حرف")]
        public string FullName { get; set; } = default!;

        [Required(ErrorMessage = "اسم المستخدم مطلوب")]
        [MaxLength(256, ErrorMessage = "اسم المستخدم طويل جداً")]
        public string UserName { get; set; } = default!;

        [Required(ErrorMessage = "البريد الإلكتروني مطلوب")]
        [EmailAddress(ErrorMessage = "البريد الإلكتروني غير صحيح")]
        [MaxLength(256, ErrorMessage = "البريد الإلكتروني طويل جداً")]
        public string Email { get; set; } = default!;

        [MaxLength(20, ErrorMessage = "رقم الجوال يجب ألا يتجاوز 20 رقماً")]
        public string? PhoneNumber { get; set; }

        [Required(ErrorMessage = "كلمة المرور مطلوبة")]
        [MinLength(6, ErrorMessage = "كلمة المرور يجب أن تكون على الأقل 6 أحرف")]
        public string Password { get; set; } = default!;

        [Required(ErrorMessage = "تأكيد كلمة المرور مطلوب")]
        [Compare("Password", ErrorMessage = "كلمة المرور وتأكيدها غير متطابقين")]
        public string ConfirmPassword { get; set; } = default!;

        [Required(ErrorMessage = "اختر دوراً واحداً على الأقل")]
        [MinLength(1, ErrorMessage = "اختر دوراً واحداً على الأقل")]
        public List<string> Roles { get; set; } = new();
    }

    public class UpdateUserDto
    {
        [Required]
        public string Id { get; set; } = default!;

        [Required(ErrorMessage = "الاسم الكامل مطلوب")]
        [MaxLength(100, ErrorMessage = "الاسم الكامل يجب ألا يتجاوز 100 حرف")]
        public string FullName { get; set; } = default!;

        [Required(ErrorMessage = "اسم المستخدم مطلوب")]
        [MaxLength(256, ErrorMessage = "اسم المستخدم طويل جداً")]
        public string UserName { get; set; } = default!;

        [Required(ErrorMessage = "البريد الإلكتروني مطلوب")]
        [EmailAddress(ErrorMessage = "البريد الإلكتروني غير صحيح")]
        [MaxLength(256, ErrorMessage = "البريد الإلكتروني طويل جداً")]
        public string Email { get; set; } = default!;

        [MaxLength(20, ErrorMessage = "رقم الجوال يجب ألا يتجاوز 20 رقماً")]
        public string? PhoneNumber { get; set; }

        [Required(ErrorMessage = "اختر دوراً واحداً على الأقل")]
        [MinLength(1, ErrorMessage = "اختر دوراً واحداً على الأقل")]
        public List<string> Roles { get; set; } = new();
    }

    /// <summary>
    /// إعادة تعيين كلمة مرور مستخدم بواسطة المدير (بدون معرفة كلمة المرور الحالية)
    /// </summary>
    public class ResetUserPasswordDto
    {
        [Required(ErrorMessage = "كلمة المرور الجديدة مطلوبة")]
        [MinLength(6, ErrorMessage = "كلمة المرور يجب أن تكون على الأقل 6 أحرف")]
        public string NewPassword { get; set; } = default!;

        [Required(ErrorMessage = "تأكيد كلمة المرور مطلوب")]
        [Compare("NewPassword", ErrorMessage = "كلمة المرور وتأكيدها غير متطابقين")]
        public string ConfirmNewPassword { get; set; } = default!;
    }
}
