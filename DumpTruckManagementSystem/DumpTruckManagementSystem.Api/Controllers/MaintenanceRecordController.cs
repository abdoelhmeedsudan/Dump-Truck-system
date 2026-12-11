using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Queries.Preventive;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Complete;
using DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Create;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Delete;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Update;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Queries.Query;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DumpTruckManagementSystem.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MaintenanceRecordController : BaseApiController<MaintenanceRecordController>
    {
        [HttpGet]
        public async Task<IActionResult> GetAsync([FromQuery] MaintenanceRecordParamDto param)
        {
            return await APIExecute(new GetAllMaintenanceRecordQuery(param));
        }

        /// <summary>جدول الصيانة الدورية (onlyAlerts=true: المستحقة/القريبة/المتأخرة فقط).</summary>
        [HttpGet("preventive")]
        public async Task<IActionResult> GetPreventiveAsync([FromQuery] bool onlyAlerts = false)
        {
            return await APIExecute(new GetPreventiveMaintenanceQuery(onlyAlerts));
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetByIdAsync(Guid id)
        {
            return await APIExecute(new GetMaintenanceRecordDtoByIdQuery(id));
        }

        [HttpPost]
        public async Task<IActionResult> CreateAsync([FromBody] CreateMaintenanceRecordDto body)
        {
            var userId = Guid.TryParse(CurrentUserId, out var parsedUserId) ? parsedUserId : Guid.Empty;
            return await APIExecute(new CreateMaintenanceRecordCommand(userId, body));
        }

        [HttpPut]
        public async Task<IActionResult> UpdateAsync([FromBody] UpdateMaintenanceRecordDto body)
        {
            var userId = Guid.TryParse(CurrentUserId, out var parsedUserId) ? parsedUserId : Guid.Empty;
            return await APIExecute(new UpdateMaintenanceRecordCommand(userId, body));
        }

        /// <summary>إنهاء صيانة مفتوحة.</summary>
        [HttpPost("{id}/complete")]
        public async Task<IActionResult> CompleteAsync(Guid id, [FromBody] CompleteMaintenanceRecordDto body)
        {
            var userId = Guid.TryParse(CurrentUserId, out var parsedUserId) ? parsedUserId : Guid.Empty;
            return await APIExecute(new CompleteMaintenanceRecordCommand(userId, id, body));
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteAsync(Guid id)
        {
            var userId = Guid.TryParse(CurrentUserId, out var parsedUserId) ? parsedUserId : Guid.Empty;
            return await APIExecute(new DeleteMaintenanceRecordCommand(userId, id));
        }
    }
}
