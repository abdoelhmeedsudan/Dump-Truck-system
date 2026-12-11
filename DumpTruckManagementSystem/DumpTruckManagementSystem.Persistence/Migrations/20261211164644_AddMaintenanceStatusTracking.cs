using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DumpTruckManagementSystem.Persistence.Migrations
{
    // NOTE: EF also scaffolds an UpdateData for the seeded admin PasswordHash on every migration,
    // because AppUserConfiguration computes a new hash at each build. It was removed on purpose so that
    // applying this migration never resets the admin password. Only additive, nullable/defaulted changes remain.
    /// <inheritdoc />
    public partial class AddMaintenanceStatusTracking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_MaintenanceRecords_DumpTruckId",
                table: "MaintenanceRecords");

            migrationBuilder.AddColumn<DateOnly>(
                name: "EndDate",
                table: "MaintenanceRecords",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "MaintenanceRecords",
                type: "int",
                nullable: false,
                defaultValue: 2);

            migrationBuilder.AddColumn<bool>(
                name: "TruckStopped",
                table: "MaintenanceRecords",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceRecords_DumpTruckId_Status",
                table: "MaintenanceRecords",
                columns: new[] { "DumpTruckId", "Status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_MaintenanceRecords_DumpTruckId_Status",
                table: "MaintenanceRecords");

            migrationBuilder.DropColumn(
                name: "EndDate",
                table: "MaintenanceRecords");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "MaintenanceRecords");

            migrationBuilder.DropColumn(
                name: "TruckStopped",
                table: "MaintenanceRecords");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceRecords_DumpTruckId",
                table: "MaintenanceRecords",
                column: "DumpTruckId");
        }
    }
}
