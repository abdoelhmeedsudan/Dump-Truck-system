BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211164644_AddMaintenanceStatusTracking'
)
BEGIN
    DROP INDEX [IX_MaintenanceRecords_DumpTruckId] ON [MaintenanceRecords];
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211164644_AddMaintenanceStatusTracking'
)
BEGIN
    ALTER TABLE [MaintenanceRecords] ADD [EndDate] date NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211164644_AddMaintenanceStatusTracking'
)
BEGIN
    ALTER TABLE [MaintenanceRecords] ADD [Status] int NOT NULL DEFAULT 2;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211164644_AddMaintenanceStatusTracking'
)
BEGIN
    ALTER TABLE [MaintenanceRecords] ADD [TruckStopped] bit NOT NULL DEFAULT CAST(0 AS bit);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211164644_AddMaintenanceStatusTracking'
)
BEGIN
    CREATE INDEX [IX_MaintenanceRecords_DumpTruckId_Status] ON [MaintenanceRecords] ([DumpTruckId], [Status]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211164644_AddMaintenanceStatusTracking'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261211164644_AddMaintenanceStatusTracking', N'8.0.22');
END;
GO

COMMIT;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211165537_AddPreventiveMaintenanceIntervals'
)
BEGIN
    ALTER TABLE [MaintenanceTypes] ADD [IntervalDays] int NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211165537_AddPreventiveMaintenanceIntervals'
)
BEGIN
    ALTER TABLE [MaintenanceTypes] ADD [IntervalTrips] int NULL;
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211165537_AddPreventiveMaintenanceIntervals'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261211165537_AddPreventiveMaintenanceIntervals', N'8.0.22');
END;
GO

COMMIT;
GO

