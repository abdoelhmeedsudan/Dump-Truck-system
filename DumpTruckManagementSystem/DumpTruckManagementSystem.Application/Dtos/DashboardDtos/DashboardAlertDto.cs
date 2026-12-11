namespace DumpTruckManagementSystem.Application.Dtos.DashboardDtos
{
    /// <summary>
    /// تنبيه في لوحة التحكم.
    /// </summary>
    public class DashboardAlertDto
    {
        /// <summary>idle | maintenance | expenses | preventive</summary>
        public string Type { get; set; } = default!;

        /// <summary>info | warning | danger</summary>
        public string Level { get; set; } = "warning";

        public string Title { get; set; } = default!;
        public string Message { get; set; } = default!;
        public Guid? DumpTruckId { get; set; }
    }
}
