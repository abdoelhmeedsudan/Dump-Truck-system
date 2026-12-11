using AutoMapper;
using DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos;
using DumpTruckManagementSystem.Application.Rules;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Complete
{
    /// <summary>
    /// إنهاء صيانة مفتوحة: تصبح مكتملة بتاريخ انتهاء، ويعود القلاب نشطاً إن لم تبقَ له صيانة متوقفة مفتوحة.
    /// </summary>
    public record CompleteMaintenanceRecordCommand(Guid userId, Guid id, CompleteMaintenanceRecordDto body)
        : IRequest<Response<MaintenanceRecordDto>>;

    public class CompleteMaintenanceRecordCommandHandler
        : IRequestHandler<CompleteMaintenanceRecordCommand, Response<MaintenanceRecordDto>>
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;

        public CompleteMaintenanceRecordCommandHandler(AppDbContext context, IMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        public async Task<Response<MaintenanceRecordDto>> Handle(CompleteMaintenanceRecordCommand request, CancellationToken ct)
        {
            var body = request.body ?? throw new BusinessRuleException("بيانات إنهاء الصيانة مطلوبة");

            var record = await _context.MaintenanceRecords.FirstOrDefaultAsync(x => x.Id == request.id, ct)
                ?? throw new NotFoundException("السجل المطلوب غير موجود أو تم حذفه");

            if (body.PartsCost < 0 || body.LaborCost < 0 || body.TotalCost < 0)
                throw new BusinessRuleException("تكاليف الصيانة لا يمكن أن تكون سالبة");

            await MaintenanceWorkflow.CompleteAsync(_context, record, body.EndDate, request.userId.ToString(), ct);

            if (body.PartsCost.HasValue) record.PartsCost = body.PartsCost.Value;
            if (body.LaborCost.HasValue) record.LaborCost = body.LaborCost.Value;
            if (body.TotalCost.HasValue) record.TotalCost = body.TotalCost.Value;
            if (body.DoneBy != null) record.DoneBy = body.DoneBy;
            if (body.Notes != null) record.Notes = body.Notes;

            await _context.SaveChangesAsync(ct);

            return new Response<MaintenanceRecordDto>
            {
                Data = _mapper.Map<MaintenanceRecordDto>(record),
                Succeeded = true,
                Message = "تم إنهاء الصيانة",
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
