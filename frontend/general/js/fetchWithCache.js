// const { ApiError } = require('../../../backend/utils/ApiError.utils.js');

export async function fetchWithCache(cacheKey, url, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
        const response = await fetch(url, { ...options, signal: options.signal || controller.signal });
        if(!response.ok){
            throw new Error("Server errro - cache utils code");
        }

        const data = await response.json();
        try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch (cacheError) {
            console.warn(`Could not save ${cacheKey} data to local storage.`, cacheError);
        }
        return {data: data, isStale: false}
    } catch (error) {
        try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) return { data: JSON.parse(cached), isStale: true };
        } catch (cacheError) {
            console.warn(`Cached ${cacheKey} data could not be read.`, cacheError);
        }
        return { data: null, isStale: false }; 
    } finally {
        clearTimeout(timeout);
    }
}

// module.exports = fetchWithCache;
