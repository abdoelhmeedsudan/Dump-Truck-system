using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DumpTruckManagementSystem.Persistence.Migrations
{
    // NOTE: EF also scaffolds an UpdateData for the seeded admin PasswordHash on every migration,
    // because AppUserConfiguration computes a new hash at each build. It was removed on purpose so that
    // applying this migration never resets the admin password. Only additive, nullable/defaulted changes remain.
    /// <inheritdoc />
    public partial class AddPreventiveMaintenanceIntervals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "IntervalDays",
                table: "MaintenanceTypes",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "IntervalTrips",
                table: "MaintenanceTypes",
                type: "int",
                nullable: true);

        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IntervalDays",
                table: "MaintenanceTypes");

            migrationBuilder.DropColumn(
                name: "IntervalTrips",
                table: "MaintenanceTypes");

        }
    }
}
