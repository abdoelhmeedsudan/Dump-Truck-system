using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Update
{
    public record UpdateUserCommand(Guid userId, UpdateUserDto body) : IRequest<Response<UserDto>>;
}
