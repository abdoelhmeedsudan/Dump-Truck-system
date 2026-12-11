using DumpTruckManagementSystem.Shared.Wrappers;

namespace DumpTruckManagementSystem.Application.Dtos.ShiftExpenseDtos
{
    public class ShiftExpenseParamDto : PaginationParamsDto
    {
        public string? SearchTerm { get; set; }
        public Guid? ShiftTruckEntryId { get; set; }
        public Guid? ExpenseTypeId { get; set; }
        public Guid? DumpTruckId { get; set; }
        public Guid? SiteId { get; set; }
        /// <summary>من تاريخ (شامل).</summary>
        public DateOnly? FromDate { get; set; }
        /// <summary>إلى تاريخ (شامل).</summary>
        public DateOnly? ToDate { get; set; }
    }
}
