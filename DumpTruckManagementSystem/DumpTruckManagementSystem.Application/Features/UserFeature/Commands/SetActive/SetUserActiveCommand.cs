using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Commands.SetActive
{
    /// <summary>تفعيل أو إيقاف حساب (الإيقاف يمنع تسجيل الدخول ولا يحذف أي بيانات)</summary>
    public record SetUserActiveCommand(string currentUserId, string id, bool isActive) : IRequest<Response<UserDto>>;
}
