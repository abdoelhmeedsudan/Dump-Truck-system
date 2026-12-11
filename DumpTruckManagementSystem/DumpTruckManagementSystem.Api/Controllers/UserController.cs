using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Create;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.ResetPassword;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.SetActive;
using DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Update;
using DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Query;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DumpTruckManagementSystem.Api.Controllers
{
    /// <summary>
    /// إدارة المستخدمين: عرض، إضافة، تعديل، تعيين الأدوار، إعادة تعيين كلمة المرور، تفعيل/إيقاف.
    /// لا يوجد حذف نهائي للمستخدمين حفاظاً على السجلات المرتبطة بهم (CreatedBy/EditBy)، والبديل هو الإيقاف.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class UserController : BaseApiController<UserController>
    {
        private Guid CurrentUserGuid => Guid.TryParse(CurrentUserId, out var id) ? id : Guid.Empty;

        [HttpGet]
        public async Task<IActionResult> GetAsync([FromQuery] UserParamDto param)
            => await APIExecute(new GetAllUserQuery(param));

        [HttpGet("roles")]
        public async Task<IActionResult> GetRolesAsync()
            => await APIExecute(new GetRolesQuery());

        [HttpGet("{id}")]
        public async Task<IActionResult> GetByIdAsync(string id)
            => await APIExecute(new GetUserByIdQuery(id));

        [HttpPost]
        public async Task<IActionResult> CreateAsync([FromBody] CreateUserDto body)
            => await APIExecute(new CreateUserCommand(CurrentUserGuid, body));

        [HttpPut]
        public async Task<IActionResult> UpdateAsync([FromBody] UpdateUserDto body)
            => await APIExecute(new UpdateUserCommand(CurrentUserGuid, body));

        [HttpPost("{id}/reset-password")]
        public async Task<IActionResult> ResetPasswordAsync(string id, [FromBody] ResetUserPasswordDto body)
            => await APIExecute(new ResetUserPasswordCommand(CurrentUserId, id, body));

        [HttpPost("{id}/activate")]
        public async Task<IActionResult> ActivateAsync(string id)
            => await APIExecute(new SetUserActiveCommand(CurrentUserId, id, true));

        [HttpPost("{id}/deactivate")]
        public async Task<IActionResult> DeactivateAsync(string id)
            => await APIExecute(new SetUserActiveCommand(CurrentUserId, id, false));
    }
}
