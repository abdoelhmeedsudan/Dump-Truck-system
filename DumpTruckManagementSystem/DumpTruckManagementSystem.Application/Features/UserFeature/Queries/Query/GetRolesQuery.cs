using DumpTruckManagementSystem.Application.Dtos.UserDtos;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;

namespace DumpTruckManagementSystem.Application.Features.UserFeature.Queries.Query
{
    /// <summary>قائمة الأدوار المتاحة للاختيار عند إضافة/تعديل مستخدم</summary>
    public record GetRolesQuery() : IRequest<Response<List<string>>>;
}
