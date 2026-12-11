namespace DumpTruckManagementSystem.Application.Dtos.MaintenanceTypeDtos
{
    public class UpdateMaintenanceTypeDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = default!;
        public bool IsActive { get; set; }
        public string? Notes { get; set; }

        /// <summary>الصيانة الدورية: كل كم يوم (اختياري).</summary>
        public int? IntervalDays { get; set; }

        /// <summary>الصيانة الدورية: كل كم نقلة (اختياري).</summary>
        public int? IntervalTrips { get; set; }
    }
}
