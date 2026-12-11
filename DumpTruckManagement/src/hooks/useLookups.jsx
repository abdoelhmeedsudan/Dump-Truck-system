import React, { useState, useEffect, useCallback } from 'react'
import { lookupApi, extractArrayFromResponse } from '../services/apiService'

/**
 * Loads a dropdown list from GET /api/Lookup/{type} (all non-deleted items, no paging).
 * Each item: { id, name, isActive, info, parentId }
 */
export function useLookup(type) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    try {
      setLoading(true)
      const data = await lookupApi.get(type)
      setItems(extractArrayFromResponse(data))
    } catch (err) {
      console.error(`Error loading lookup "${type}":`, err)
    } finally {
      setLoading(false)
    }
  }, [type])

  useEffect(() => {
    reload()
  }, [reload])

  return { items, loading, reload }
}

export function useSites() {
  const { items, loading, reload } = useLookup('sites')
  return { sites: items, loading, reload }
}

export function useDrivers() {
  const { items, loading, reload } = useLookup('drivers')
  return { drivers: items, loading, reload }
}

export function useDumpTrucks() {
  const { items, loading, reload } = useLookup('dump-trucks')
  return { dumpTrucks: items, loading, reload }
}

export function useExpenseTypes() {
  const { items, loading, reload } = useLookup('expense-types')
  return { expenseTypes: items, loading, reload }
}

export function useMaintenanceTypes() {
  const { items, loading, reload } = useLookup('maintenance-types')
  return { maintenanceTypes: items, loading, reload }
}

export function useShifts() {
  const { items, loading, reload } = useLookup('shifts')
  return { shifts: items, loading, reload }
}

export function useShiftTruckEntries() {
  const { items, loading, reload } = useLookup('shift-truck-entries')
  return { shiftTruckEntries: items, loading, reload }
}

/** Display name for an id, or '—' when empty. */
export function lookupName(items, id) {
  if (!id) return '—'
  const item = items.find(x => x.id === id)
  return item ? item.name : id
}

/**
 * <option> elements for a lookup list.
 * Inactive items are shown disabled (with the reason) so they cannot be picked for new records,
 * but the currently selected value stays visible when editing an old record.
 */
export function renderLookupOptions(items, selectedId, filter) {
  return items
    .filter(x => (filter ? filter(x) : true) || x.id === selectedId)
    .map(x => (
      <option key={x.id} value={x.id} disabled={!x.isActive && x.id !== selectedId}>
        {x.info ? `${x.name} (${x.info})` : x.name}
      </option>
    ))
}
