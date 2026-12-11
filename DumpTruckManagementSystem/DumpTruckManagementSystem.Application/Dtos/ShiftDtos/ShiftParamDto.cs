using DumpTruckManagementSystem.Shared.Wrappers;

namespace DumpTruckManagementSystem.Application.Dtos.ShiftDtos
{
    public class ShiftParamDto : PaginationParamsDto
    {
        public string? SearchTerm { get; set; }
        public Guid? SiteId { get; set; }
        /// <summary>من تاريخ (شامل).</summary>
        public DateOnly? FromDate { get; set; }
        /// <summary>إلى تاريخ (شامل).</summary>
        public DateOnly? ToDate { get; set; }
    }
}
