using DumpTruckManagementSystem.Application.Dtos.DailyShiftDtos;
using DumpTruckManagementSystem.Application.Features.DailyShiftFeature;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DumpTruckManagementSystem.Api.Controllers
{
    /// <summary>
    /// إدخال وردية يوم كاملة دفعة واحدة.
    /// GET  api/DailyShift?date=yyyy-MM-dd&amp;siteId=...  → الوردية بسطورها ومصاريفها (أو فارغة)
    /// POST api/DailyShift                                → حفظ الوردية كاملة
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class DailyShiftController : BaseApiController<DailyShiftController>
    {
        [HttpGet]
        public async Task<IActionResult> GetAsync([FromQuery] DateOnly date, [FromQuery] Guid siteId)
        {
            return await APIExecute(new GetDailyShiftQuery(date, siteId));
        }

        [HttpPost]
        public async Task<IActionResult> SaveAsync([FromBody] DailyShiftDto body)
        {
            var userId = Guid.TryParse(CurrentUserId, out var parsedUserId) ? parsedUserId : Guid.Empty;
            return await APIExecute(new SaveDailyShiftCommand(userId, body));
        }
    }
}
