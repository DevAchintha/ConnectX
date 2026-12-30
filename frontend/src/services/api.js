export async function apiRequest(url, options = {}) {
    const response = await fetch(url, options);

    if (response.status === 401) {
        window.dispatchEvent(new Event("connectx:unauthorized"));
    }

    return response;
}
