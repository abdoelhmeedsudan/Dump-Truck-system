using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Query;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Handler
{
    public class GetAllUserQueryHandler : IRequestHandler<GetAllUserQuery, Response<PagedList<UserDto>>>
    {
        private readonly AppDbContext _context;

        public GetAllUserQueryHandler(AppDbContext context) => _context = context;

        public async Task<Response<PagedList<UserDto>>> Handle(GetAllUserQuery request, CancellationToken cancellationToken)
        {
            var param = request.Param;
            var users = _context.Users.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(param.SearchTerm))
            {
                var search = param.SearchTerm.Trim();
                users = users.Where(u =>
                    (u.FullName != null && u.FullName.Contains(search)) ||
                    (u.UserName != null && u.UserName.Contains(search)) ||
                    (u.Email != null && u.Email.Contains(search)) ||
                    (u.PhoneNumber != null && u.PhoneNumber.Contains(search)));
            }

            if (!string.IsNullOrWhiteSpace(param.Role))
            {
                var role = param.Role.Trim().ToUpper();
                users = users.Where(u => _context.UserRoles
                    .Any(ur => ur.UserId == u.Id && _context.Roles.Any(r => r.Id == ur.RoleId && r.NormalizedName == role)));
            }

            if (param.IsActive.HasValue)
            {
                var now = DateTimeOffset.UtcNow;
                users = param.IsActive.Value
                    ? users.Where(u => u.LockoutEnd == null || u.LockoutEnd <= now)
                    : users.Where(u => u.LockoutEnd != null && u.LockoutEnd > now);
            }

            var query = UserManagement.ProjectUsers(_context, users.OrderBy(u => u.FullName).ThenBy(u => u.UserName));
            var data = await PagedList<UserDto>.ToPagedListAsync(query, param.PageNumber, param.PageSize, cancellationToken);

            return new Response<PagedList<UserDto>> { Data = data, Succeeded = true, HttpStatusCode = HttpStatusCode.OK };
        }
    }

    public class GetUserByIdQueryHandler : IRequestHandler<GetUserByIdQuery, Response<UserDto>>
    {
        private readonly AppDbContext _context;

        public GetUserByIdQueryHandler(AppDbContext context) => _context = context;

        public async Task<Response<UserDto>> Handle(GetUserByIdQuery request, CancellationToken cancellationToken)
            => new Response<UserDto>
            {
                Data = await UserManagement.LoadDtoAsync(_context, request.Id, cancellationToken),
                Succeeded = true,
                HttpStatusCode = HttpStatusCode.OK
            };
    }

    public class GetRolesQueryHandler : IRequestHandler<GetRolesQuery, Response<List<string>>>
    {
        private readonly AppDbContext _context;

        public GetRolesQueryHandler(AppDbContext context) => _context = context;

        public async Task<Response<List<string>>> Handle(GetRolesQuery request, CancellationToken cancellationToken)
            => new Response<List<string>>
            {
                Data = await _context.Roles.AsNoTracking().Select(r => r.Name!).OrderBy(n => n).ToListAsync(cancellationToken),
                Succeeded = true,
                HttpStatusCode = HttpStatusCode.OK
            };
    }
}
