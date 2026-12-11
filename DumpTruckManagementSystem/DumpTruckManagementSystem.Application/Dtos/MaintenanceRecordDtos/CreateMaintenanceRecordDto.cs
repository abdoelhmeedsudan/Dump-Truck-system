using DumpTruckManagementSystem.Domain.Enums;
namespace DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos
{
    public class CreateMaintenanceRecordDto
    {
        public DateOnly MaintenanceDate { get; set; }
        public Guid DumpTruckId { get; set; }
        public Guid MaintenanceTypeId { get; set; }
        public decimal PartsCost { get; set; }
        public decimal LaborCost { get; set; }
        public decimal TotalCost { get; set; }
        public string? DoneBy { get; set; }
        public string? Notes { get; set; }

        /// <summary>هل القلاب متوقف عن العمل بسبب هذه الصيانة (يحوّل القلاب إلى "تحت الصيانة" إن كانت مفتوحة).</summary>
        public bool TruckStopped { get; set; }

        /// <summary>اختياري: فارغ = مفتوحة إذا كان القلاب متوقفاً، وإلا مكتملة.</summary>
        public MaintenanceStatus? Status { get; set; }

        /// <summary>تاريخ الانتهاء للصيانة المكتملة (فارغ = نفس تاريخ البداية). يجب أن يكون فارغاً للمفتوحة.</summary>
        public DateOnly? EndDate { get; set; }
    }
}
