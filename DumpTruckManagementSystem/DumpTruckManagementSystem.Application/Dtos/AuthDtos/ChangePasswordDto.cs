using System.ComponentModel.DataAnnotations;

namespace DumpTruckManagementSystem.Application.Dtos.AuthDtos
{
    /// <summary>
    /// بيانات تغيير كلمة مرور المستخدم الحالي
    /// </summary>
    public class ChangePasswordDto
    {
        /// <summary>
        /// كلمة المرور الحالية
        /// </summary>
        [Required(ErrorMessage = "كلمة المرور الحالية مطلوبة")]
        public string CurrentPassword { get; set; } = default!;

        /// <summary>
        /// كلمة المرور الجديدة
        /// </summary>
        [Required(ErrorMessage = "كلمة المرور الجديدة مطلوبة")]
        [MinLength(6, ErrorMessage = "كلمة المرور يجب أن تكون على الأقل 6 أحرف")]
        public string NewPassword { get; set; } = default!;

        /// <summary>
        /// تأكيد كلمة المرور الجديدة
        /// </summary>
        [Required(ErrorMessage = "تأكيد كلمة المرور مطلوب")]
        [Compare("NewPassword", ErrorMessage = "كلمة المرور وتأكيدها غير متطابقين")]
        public string ConfirmNewPassword { get; set; } = default!;
    }
}
