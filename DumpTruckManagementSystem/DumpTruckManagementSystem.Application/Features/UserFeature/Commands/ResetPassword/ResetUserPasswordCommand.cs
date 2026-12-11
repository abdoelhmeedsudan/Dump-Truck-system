using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Commands.ResetPassword
{
    /// <param name="currentUserId">المدير الذي ينفذ العملية</param>
    /// <param name="id">المستخدم المطلوب إعادة تعيين كلمة مروره</param>
    public record ResetUserPasswordCommand(string currentUserId, string id, ResetUserPasswordDto body) : IRequest<Response<bool>>;
}
