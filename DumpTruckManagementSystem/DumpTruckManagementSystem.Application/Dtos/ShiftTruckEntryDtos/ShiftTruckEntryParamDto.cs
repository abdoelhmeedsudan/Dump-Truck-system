using DumpTruckManagementSystem.Shared.Wrappers;

namespace DumpTruckManagementSystem.Application.Dtos.ShiftTruckEntryDtos
{
    public class ShiftTruckEntryParamDto : PaginationParamsDto
    {
        public string? SearchTerm { get; set; }
        public Guid? ShiftId { get; set; }
        public Guid? DumpTruckId { get; set; }
        public Guid? DriverId { get; set; }
        public Guid? SiteId { get; set; }
        /// <summary>من تاريخ (شامل).</summary>
        public DateOnly? FromDate { get; set; }
        /// <summary>إلى تاريخ (شامل).</summary>
        public DateOnly? ToDate { get; set; }
    }
}
