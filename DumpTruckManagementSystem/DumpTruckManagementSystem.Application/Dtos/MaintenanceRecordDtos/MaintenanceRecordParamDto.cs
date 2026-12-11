using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Shared.Wrappers;

namespace DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos
{
    public class MaintenanceRecordParamDto : PaginationParamsDto
    {
        public string? SearchTerm { get; set; }
        public Guid? DumpTruckId { get; set; }
        public Guid? MaintenanceTypeId { get; set; }
        /// <summary>من تاريخ (شامل).</summary>
        /// <summary>تصفية حسب الحالة (مفتوحة / مكتملة).</summary>
        public MaintenanceStatus? Status { get; set; }
        public DateOnly? FromDate { get; set; }
        /// <summary>إلى تاريخ (شامل).</summary>
        public DateOnly? ToDate { get; set; }
    }
}
