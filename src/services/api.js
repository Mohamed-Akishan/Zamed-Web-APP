// src/services/api.js

const API_URL =
  import.meta.env.VITE_API_URL ||
  (window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000/api'
    : window.location.hostname.endsWith('.vercel.app')
      ? 'https://zamed-backend-1.onrender.com/api'
      : 'https://zamed-backend-1.onrender.com/api');

// ============================================================
// RATE LIMITING FIX - Exponential Backoff with Retry
// ============================================================
const MAX_RETRIES = 3;
const BASE_DELAY = 2000;
const API_TIMEOUT_MS = 12000;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Get token from localStorage
const getToken = () => localStorage.getItem('token');

// ============================================================
// API REQUEST HELPER WITH RATE LIMITING
// ============================================================
const apiRequest = async (endpoint, options = {}, retryCount = 0) => {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` }),
        ...options.headers
    };
    const controller = new AbortController();
    const externalSignal = options.signal;
    const abortFromExternalSignal = () => controller.abort(externalSignal.reason);

    if (externalSignal?.aborted) {
        abortFromExternalSignal();
    } else {
        externalSignal?.addEventListener('abort', abortFromExternalSignal, { once: true });
    }

    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    
    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers,
            signal: controller.signal
        });
        
        // Handle rate limiting (429)
        if (response.status === 429) {
            if (retryCount < MAX_RETRIES) {
                const delay = BASE_DELAY * Math.pow(2, retryCount);
                console.log(`⏳ Rate limited on ${endpoint}. Retry ${retryCount + 1}/${MAX_RETRIES} after ${delay}ms`);
                
                // Dispatch event for UI feedback
                window.dispatchEvent(new CustomEvent('apiRateLimited', {
                    detail: { 
                        retry: retryCount + 1, 
                        maxRetries: MAX_RETRIES,
                        endpoint 
                    }
                }));
                
                await sleep(delay);
                return apiRequest(endpoint, options, retryCount + 1);
            }
            
            // Max retries exceeded
            const error = new Error('Server is busy. Please try again later.');
            error.status = 429;
            error.retries = retryCount;
            throw error;
        }
        
        // Handle other non-OK responses
        if (!response.ok) {
            let errorData;
            try {
                errorData = await response.json();
            } catch {
                errorData = { message: response.statusText || 'Something went wrong' };
            }
            
            const error = new Error(errorData.message || 'Something went wrong');
            error.status = response.status;
            error.data = errorData;
            throw error;
        }
        
        // Parse successful response
        const data = await response.json();
        return data;
        
    } catch (error) {
        if (controller.signal.aborted && !externalSignal?.aborted) {
            const timeoutError = new Error(`Request to ${endpoint} timed out after ${API_TIMEOUT_MS / 1000} seconds`);
            timeoutError.name = 'TimeoutError';
            timeoutError.status = 0;
            throw timeoutError;
        }

        // Handle network errors with retry
        if (error.message?.includes('fetch') || 
            error.message?.includes('Network') ||
            error.message?.includes('Failed to fetch')) {
            
            if (retryCount < MAX_RETRIES) {
                const delay = BASE_DELAY * Math.pow(2, retryCount);
                console.log(`🌐 Network error on ${endpoint}. Retry ${retryCount + 1}/${MAX_RETRIES} after ${delay}ms`);
                
                window.dispatchEvent(new CustomEvent('apiNetworkError', {
                    detail: { 
                        retry: retryCount + 1, 
                        maxRetries: MAX_RETRIES,
                        endpoint 
                    }
                }));
                
                await sleep(delay);
                return apiRequest(endpoint, options, retryCount + 1);
            }
        }
        
        // Re-throw the error
        throw error;
    } finally {
        clearTimeout(timeoutId);
        externalSignal?.removeEventListener('abort', abortFromExternalSignal);
    }
};

// ============================================================
// AUTH APIs
// ============================================================
export const authAPI = {
    register: (userData) => apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    }),
    login: (email, password) => apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
    }),
    getProfile: () => apiRequest('/auth/me'),
    updateProfile: (data) => apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(data)
    })
};

// ============================================================
// PRODUCT APIs
// ============================================================
export const productAPI = {
    getAll: (params = {}) => {
        const query = new URLSearchParams(params).toString();
        return apiRequest(`/products${query ? `?${query}` : ''}`);
    },
    getById: (id) => apiRequest(`/products/${id}`),
    getFeatured: () => apiRequest('/products/featured'),
    getNewArrivals: () => apiRequest('/products/new-arrivals'),
    getByGender: (gender) => apiRequest(`/products/gender/${gender}`),
    getByCategory: (category) => apiRequest(`/products/category/${category}`),
    search: (query) => apiRequest(`/products/search?q=${encodeURIComponent(query)}`),
    create: (productData) => apiRequest('/products', {
        method: 'POST',
        body: JSON.stringify(productData)
    }),
    update: (id, productData) => apiRequest(`/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify(productData)
    }),
    delete: (id) => apiRequest(`/products/${id}`, {
        method: 'DELETE'
    })
};

// ============================================================
// ORDER APIs
// ============================================================
export const orderAPI = {
    create: (orderData) => apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify(orderData)
    }),
    getMyOrders: () => apiRequest('/orders/my-orders'),
    getById: (id) => apiRequest(`/orders/${id}`),
    getAll: (params = {}) => {
        const query = new URLSearchParams(params).toString();
        return apiRequest(`/orders${query ? `?${query}` : ''}`);
    },
    cancel: (id, note) => apiRequest(`/orders/${id}/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ note })
    }),
    updateStatus: (id, status, note) => apiRequest(`/orders/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, note })
    })
};

// ============================================================
// USER APIs
// ============================================================
export const userAPI = {
    getProfile: () => apiRequest('/users/profile'),
    getAll: () => apiRequest('/users'),
    getById: (id) => apiRequest(`/users/${id}`),
    updateRole: (id, role) => apiRequest(`/users/${id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role })
    }),
    addToFavorites: (productId) => apiRequest(`/users/favorites/${productId}`, {
        method: 'POST'
    }),
    removeFromFavorites: (productId) => apiRequest(`/users/favorites/${productId}`, {
        method: 'DELETE'
    }),
    addAddress: (address) => apiRequest('/users/addresses', {
        method: 'POST',
        body: JSON.stringify(address)
    }),
    deleteAddress: (addressId) => apiRequest(`/users/addresses/${addressId}`, {
        method: 'DELETE'
    }),
    setDefaultAddress: (addressId) => apiRequest(`/users/addresses/${addressId}/default`, {
        method: 'PUT'
    })
};

// ============================================================
// CATEGORY APIs
// ============================================================
export const categoryAPI = {
    getAll: () => apiRequest('/categories'),
    getById: (id) => apiRequest(`/categories/${id}`),
    create: (categoryData) => apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify(categoryData)
    }),
    update: (id, categoryData) => apiRequest(`/categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify(categoryData)
    }),
    delete: (id) => apiRequest(`/categories/${id}`, {
        method: 'DELETE'
    }),
    toggleStatus: (id) => apiRequest(`/categories/${id}/toggle`, {
        method: 'PATCH'
    })
};

// ============================================================
// REVIEW APIs
// ============================================================
export const reviewAPI = {
    add: (productId, data) => apiRequest(`/reviews/${productId}`, {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getProductReviews: (productId) => apiRequest(`/reviews/${productId}`),
    getMyReviews: () => apiRequest('/reviews/my/reviews'),
    getAllAdmin: () => apiRequest('/reviews/admin/all'),
    updateStatus: (reviewId, status) => apiRequest(`/reviews/${reviewId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status })
    }),
    delete: (reviewId) => apiRequest(`/reviews/${reviewId}`, {
        method: 'DELETE'
    })
};

// ============================================================
// RETURN APIs
// ============================================================
export const returnAPI = {
    create: (returnData) => apiRequest('/returns', {
        method: 'POST',
        body: JSON.stringify(returnData)
    }),
    getMyReturns: () => apiRequest('/returns/my-returns'),
    getAll: () => apiRequest('/returns'),
    getById: (id) => apiRequest(`/returns/${id}`),
    updateStatus: (id, status, adminNote) => apiRequest(`/returns/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, adminNote })
    })
};

// ============================================================
// DASHBOARD APIs
// ============================================================
export const dashboardAPI = {
    getStats: () => apiRequest('/dashboard/stats'),
    getSalesChart: (days = 7) => apiRequest(`/dashboard/sales-chart?days=${days}`),
    getTopProducts: (limit = 10) => apiRequest(`/dashboard/top-products?limit=${limit}`)
};

// ============================================================
// UPLOAD APIs
// ============================================================
export const uploadAPI = {
    uploadImage: (imageData, filename) => apiRequest('/upload/image', {
        method: 'POST',
        body: JSON.stringify({ image: imageData, filename })
    }),
    deleteImage: (filename) => apiRequest(`/upload/image/${filename}`, {
        method: 'DELETE'
    })
};

// ============================================================
// COUPON APIs
// ============================================================
export const couponAPI = {
    getAll: () => apiRequest('/coupons'),
    getById: (id) => apiRequest(`/coupons/${id}`),
    create: (couponData) => apiRequest('/coupons', {
        method: 'POST',
        body: JSON.stringify(couponData)
    }),
    update: (id, couponData) => apiRequest(`/coupons/${id}`, {
        method: 'PUT',
        body: JSON.stringify(couponData)
    }),
    delete: (id) => apiRequest(`/coupons/${id}`, {
        method: 'DELETE'
    }),
    validate: (code) => apiRequest(`/coupons/validate/${code}`)
};

// ============================================================
// SETTINGS APIs
// ============================================================
export const settingsAPI = {
    getSettings: () => apiRequest('/settings', { cache: 'no-store' }),
    updateSettings: (settings) => apiRequest('/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
    }),
    getSiteInfo: () => apiRequest('/settings/site-info'),
    updateSiteInfo: (siteInfo) => apiRequest('/settings/site-info', {
        method: 'PUT',
        body: JSON.stringify(siteInfo)
    })
};

// ============================================================
// SUPPORT APIs
// ============================================================
export const supportAPI = {
    sendMessage: (data) => apiRequest('/support/contact', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getTickets: () => apiRequest('/support/tickets'),
    getTicketById: (id) => apiRequest(`/support/tickets/${id}`),
    replyToTicket: (id, message) => apiRequest(`/support/tickets/${id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message })
    }),
    closeTicket: (id) => apiRequest(`/support/tickets/${id}/close`, {
        method: 'PUT'
    })
};

// ============================================================
// NEWSLETTER APIs
// ============================================================
export const newsletterAPI = {
    subscribe: (email) => apiRequest('/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email })
    }),
    unsubscribe: (email) => apiRequest('/newsletter/unsubscribe', {
        method: 'POST',
        body: JSON.stringify({ email })
    }),
    getAllSubscribers: () => apiRequest('/newsletter/subscribers'),
    sendNewsletter: (data) => apiRequest('/newsletter/send', {
        method: 'POST',
        body: JSON.stringify(data)
    })
};

// ============================================================
// WISHLIST APIs (Alias for Favorites)
// ============================================================
export const wishlistAPI = {
    getWishlist: () => apiRequest('/users/favorites'),
    addToWishlist: (productId) => apiRequest(`/users/favorites/${productId}`, {
        method: 'POST'
    }),
    removeFromWishlist: (productId) => apiRequest(`/users/favorites/${productId}`, {
        method: 'DELETE'
    }),
    isInWishlist: (productId) => apiRequest(`/users/favorites/check/${productId}`)
};

// ============================================================
// DEFAULT EXPORT
// ============================================================
export default {
    auth: authAPI,
    products: productAPI,
    orders: orderAPI,
    users: userAPI,
    categories: categoryAPI,
    reviews: reviewAPI,
    returns: returnAPI,
    dashboard: dashboardAPI,
    upload: uploadAPI,
    coupons: couponAPI,
    settings: settingsAPI,
    support: supportAPI,
    newsletter: newsletterAPI,
    wishlist: wishlistAPI
};