using DumpTruckManagementSystem.Application.Features.ReportFeature;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DumpTruckManagementSystem.Api.Controllers
{
    /// <summary>
    /// التقارير: GET api/Report/{type}?from=yyyy-MM-dd&amp;to=yyyy-MM-dd
    /// type: trucks | drivers | sites
    /// بدون تواريخ: الشهر الحالي.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ReportController : BaseApiController<ReportController>
    {
        /// <summary>
        /// تقرير الصيانة: GET api/Report/maintenance?from=&amp;to=&amp;dumpTruckId=&amp;maintenanceTypeId=
        /// بدون تواريخ: الشهر الحالي.
        /// </summary>
        [HttpGet("maintenance")]
        public async Task<IActionResult> GetMaintenanceAsync([FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
            [FromQuery] Guid? dumpTruckId, [FromQuery] Guid? maintenanceTypeId)
        {
            var (start, end) = Range(from, to);
            return await APIExecute(new GetMaintenanceReportQuery(start, end, dumpTruckId, maintenanceTypeId));
        }

        private static (DateOnly Start, DateOnly End) Range(DateOnly? from, DateOnly? to)
        {
            var today = DateOnly.FromDateTime(DateTime.Now);
            var start = from ?? new DateOnly(today.Year, today.Month, 1);
            return (start, to ?? start.AddMonths(1).AddDays(-1));
        }

        [HttpGet("{type}")]
        public async Task<IActionResult> GetAsync(string type, [FromQuery] DateOnly? from, [FromQuery] DateOnly? to)
        {
            var (start, end) = Range(from, to);
            return await APIExecute(new GetReportQuery(type, start, end));
        }
    }
}
