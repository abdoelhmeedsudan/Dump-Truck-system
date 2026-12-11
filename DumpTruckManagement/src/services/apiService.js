const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5004/api'

// Get auth token from localStorage
function getAuthToken() {
  return localStorage.getItem('authToken')
}

// Set auth token
function setAuthToken(token) {
  localStorage.setItem('authToken', token)
}

// Remove auth token
function removeAuthToken() {
  localStorage.removeItem('authToken')
}

// Helper function to extract array from API response
// Supports: [...], { items }, { data: [...] }, { data: { items } }, { data: { data } }, { results }
export function extractArrayFromResponse(data) {
  if (data == null) return []
  if (Array.isArray(data)) return data
  if (typeof data !== 'object') return []

  const candidates = [data.data?.items, data.data?.data, data.items, data.data, data.results]
  return candidates.find(Array.isArray) || []
}

// Helper function to extract paginated data from API response
export function extractPaginatedData(data) {
  const page = data?.data
  if (page && typeof page === 'object' && Array.isArray(page.items)) {
    return {
      items: page.items,
      currentPage: page.currentPage || 1,
      totalPages: page.totalPages || 1,
      totalCount: page.totalCount || 0,
      pageSize: page.pageSize || 10,
      hasPrevious: page.hasPrevious || false,
      hasNext: page.hasNext || false
    }
  }

  // Fallback for non-standard responses
  const items = extractArrayFromResponse(data)
  return { items, currentPage: 1, totalPages: 1, totalCount: items.length }
}

// Helper function to extract object from API response (for getById)
export function extractObjectFromResponse(data) {
  if (data == null) return null
  if (typeof data === 'object' && !Array.isArray(data)) {
    const inner = data.data
    if (inner && typeof inner === 'object' && !Array.isArray(inner) && Object.keys(inner).length > 0) {
      return inner
    }
  }
  return data
}

// Builds a query string from a params object: { siteId: 'x', fromDate: '2026-01-01' } → SiteId=x&FromDate=2026-01-01
// Empty values ('' / null / undefined) are skipped.
export function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === '' || value === null || value === undefined) return
    query.append(key.charAt(0).toUpperCase() + key.slice(1), value)
  })
  return query.toString()
}

// Builds a readable message from an error body. Handles both shapes the API returns:
//  - Response<T>:            { message, errors: ['...'] }
//  - ASP.NET ProblemDetails: { title, errors: { Field: ['...'] } }  (automatic model validation)
function readErrorMessage(error) {
  if (!error || typeof error !== 'object') return null
  let details = []
  if (Array.isArray(error.errors)) {
    details = error.errors
  } else if (error.errors && typeof error.errors === 'object') {
    details = Object.values(error.errors).flat()
  }
  details = details.filter(d => typeof d === 'string' && d.trim())

  // A generic message ("بيانات غير صحيحة") is more useful with its details
  if (error.message && details.length) return `${error.message}: ${details.join('، ')}`
  if (error.message) return error.message
  if (details.length) return details.join('، ')
  return error.title || null
}

// Base fetch function with auth
async function apiRequest(endpoint, options = {}) {
  const token = getAuthToken()
  const url = `${API_BASE_URL}${endpoint}`

  const config = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  }

  let response
  try {
    response = await fetch(url, config)
  } catch {
    throw new Error('تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى')
  }

  if (response.status === 401) {
    removeAuthToken()
    globalThis.location.href = '/auth'
    throw new Error('Unauthorized')
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(readErrorMessage(error) || `حدث خطأ في الخادم (${response.status})`)
  }

  const contentType = response.headers.get('content-type')
  return contentType?.includes('application/json') ? response.json() : null
}

// Standard CRUD endpoints for a resource. getAll accepts any filter/paging params
// (camelCase), e.g. { pageNumber, pageSize, searchTerm, isActive, siteId, fromDate, toDate }.
function crudApi(resource) {
  return {
    getAll: (params = {}) => apiRequest(`/${resource}?${toQuery(params)}`),
    getById: (id) => apiRequest(`/${resource}/${id}`),
    create: (data) => apiRequest(`/${resource}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (data) => apiRequest(`/${resource}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => apiRequest(`/${resource}/${id}`, { method: 'DELETE' }),
  }
}

export const driverApi = crudApi('Driver')
export const dumpTruckApi = crudApi('DumpTruck')
export const siteApi = crudApi('Site')
export const shiftApi = crudApi('Shift')
export const shiftTruckEntryApi = crudApi('ShiftTruckEntry')
export const expenseTypeApi = crudApi('ExpenseType')
export const shiftExpenseApi = crudApi('ShiftExpense')
export const maintenanceTypeApi = crudApi('MaintenanceType')
export const maintenanceRecordApi = {
  ...crudApi('MaintenanceRecord'),
  // body: { endDate, partsCost?, laborCost?, totalCost?, doneBy?, notes? }
  complete: (id, data) => apiRequest(`/MaintenanceRecord/${id}/complete`, { method: 'POST', body: JSON.stringify(data) }),
  // Preventive schedule: [{ truckNumber, maintenanceTypeName, status, statusLabel, dueDate, daysRemaining, tripsSince, tripsRemaining, ... }]
  getPreventive: (onlyAlerts = false) => apiRequest(`/MaintenanceRecord/preventive?onlyAlerts=${onlyAlerts}`),
}
export const revenueRateApi = crudApi('RevenueRate')

// Lookup API (dropdown lists, no paging)
// type: sites | drivers | dump-trucks | expense-types | maintenance-types | shifts | shift-truck-entries
// item: { id, name, isActive, info, parentId }
export const lookupApi = {
  get: (type) => apiRequest(`/Lookup/${type}`),
}

// Daily shift (whole shift entry in one screen)
export const dailyShiftApi = {
  get: (date, siteId) => apiRequest(`/DailyShift?${toQuery({ date, siteId })}`),
  save: (data) => apiRequest('/DailyShift', { method: 'POST', body: JSON.stringify(data) }),
}

// Reports: type = trucks | drivers | sites
export const reportApi = {
  get: (type, from, to) => apiRequest(`/Report/${type}?${toQuery({ from, to })}`),
  // params: { from, to, dumpTruckId?, maintenanceTypeId? } → { byTruck, byType, byWorkshop }
  getMaintenance: (params) => apiRequest(`/Report/maintenance?${toQuery(params)}`),
}

// Dashboard API
export const dashboardApi = {
  getStats: () => apiRequest('/Dashboard'),
}

// User API
// User management (api/User): list/filter, create, edit + roles, reset password, activate/deactivate (no hard delete)
export const userApi = {
  getAll: (params = {}) => apiRequest(`/User?${toQuery(params)}`),
  getById: (id) => apiRequest(`/User/${id}`),
  getRoles: () => apiRequest('/User/roles'),
  create: (data) => apiRequest('/User', { method: 'POST', body: JSON.stringify(data) }),
  update: (data) => apiRequest('/User', { method: 'PUT', body: JSON.stringify(data) }),
  // data: { newPassword, confirmNewPassword }
  resetPassword: (id, data) => apiRequest(`/User/${id}/reset-password`, { method: 'POST', body: JSON.stringify(data) }),
  activate: (id) => apiRequest(`/User/${id}/activate`, { method: 'POST' }),
  deactivate: (id) => apiRequest(`/User/${id}/deactivate`, { method: 'POST' }),
  register: (data) => apiRequest('/Auth/register', { method: 'POST', body: JSON.stringify(data) }),
  changePassword: (data) => apiRequest('/Auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
}

// Auth functions
export const authApi = {
  login: async (email, password) => {
    // The API expects userNameOrEmail
    const response = await apiRequest('/Auth/login', {
      method: 'POST',
      body: JSON.stringify({ userNameOrEmail: email, password }),
    })

    // Handle response structure { data: { token, userName, ... } }
    const authData = response?.data || response

    if (authData?.token) {
      setAuthToken(authData.token)
      // Store user info
      if (authData.userName) localStorage.setItem('username', authData.userName)
      if (authData.userId) localStorage.setItem('userId', authData.userId)
      // Roles might be coming differently or decoded from token, skipping for now unless explicit
    }
    return response
  },
  logout: () => {
    removeAuthToken()
    localStorage.removeItem('username')
    localStorage.removeItem('userId')
    localStorage.removeItem('roles')
    globalThis.location.href = '/auth'
  },
  getToken: getAuthToken,
  isAuthenticated: () => !!getAuthToken(),
  getCurrentUser: () => ({
    username: localStorage.getItem('username'),
    userId: localStorage.getItem('userId'),
    roles: JSON.parse(localStorage.getItem('roles') || '[]')
  })
}

export default {
  driverApi,
  dumpTruckApi,
  siteApi,
  shiftApi,
  shiftTruckEntryApi,
  expenseTypeApi,
  shiftExpenseApi,
  maintenanceTypeApi,
  maintenanceRecordApi,
  revenueRateApi,
  lookupApi,
  dailyShiftApi,
  reportApi,
  dashboardApi,
  authApi,
  userApi,
}
