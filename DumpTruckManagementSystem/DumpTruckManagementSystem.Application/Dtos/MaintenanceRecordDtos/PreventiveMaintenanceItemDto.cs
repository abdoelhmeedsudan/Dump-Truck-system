namespace DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos
{
    /// <summary>
    /// حالة الصيانة الدورية لقلاب ونوع صيانة.
    /// </summary>
    public class PreventiveMaintenanceItemDto
    {
        public Guid DumpTruckId { get; set; }
        public string TruckNumber { get; set; } = default!;
        public Guid MaintenanceTypeId { get; set; }
        public string MaintenanceTypeName { get; set; } = default!;

        public int? IntervalDays { get; set; }
        public int? IntervalTrips { get; set; }

        /// <summary>تاريخ آخر صيانة مكتملة من هذا النوع (أو تاريخ إضافة القلاب إن لم توجد).</summary>
        public DateOnly LastDoneDate { get; set; }

        /// <summary>لا توجد صيانة مكتملة سابقة من هذا النوع: الحساب من تاريخ إضافة القلاب للنظام.</summary>
        public bool NoHistory { get; set; }

        public DateOnly? DueDate { get; set; }
        public int? DaysRemaining { get; set; }
        public int TripsSince { get; set; }
        public int? TripsRemaining { get; set; }

        /// <summary>Ok | DueSoon | Due | Overdue</summary>
        public string Status { get; set; } = default!;

        /// <summary>نص عربي للحالة.</summary>
        public string StatusLabel { get; set; } = default!;
    }
}
