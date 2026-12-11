namespace DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos
{
    /// <summary>
    /// إنهاء صيانة مفتوحة. التكاليف اختيارية: تُحدَّث فقط إذا أُرسلت (غالباً تُعرف عند الانتهاء).
    /// </summary>
    public class CompleteMaintenanceRecordDto
    {
        public DateOnly EndDate { get; set; }
        public decimal? PartsCost { get; set; }
        public decimal? LaborCost { get; set; }
        public decimal? TotalCost { get; set; }
        public string? DoneBy { get; set; }
        public string? Notes { get; set; }
    }
}
