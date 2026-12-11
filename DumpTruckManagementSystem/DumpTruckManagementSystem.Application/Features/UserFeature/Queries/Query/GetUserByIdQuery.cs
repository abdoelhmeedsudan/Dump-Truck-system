using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Query
{
    public record GetUserByIdQuery(string Id) : IRequest<Response<UserDto>>;
}
