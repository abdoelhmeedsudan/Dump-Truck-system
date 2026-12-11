using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Commands.Create
{
    public record CreateUserCommand(Guid userId, CreateUserDto body) : IRequest<Response<UserDto>>;
}
