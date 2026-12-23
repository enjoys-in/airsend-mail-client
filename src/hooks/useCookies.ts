import Cookies from 'js-cookie'


export const useCookies = () => {
    const setCookie = (name: string, value: string, options?: Cookies.CookieAttributes) => Cookies.set(name, value, options)
    const getCookie = (name: string) => Cookies.get(name)
    const deleteCooke = (name: string) => Cookies.remove(name)
    const clearAll = () => {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++)
            document.cookie = cookies[i] + "=;expires=" + new Date(0).toUTCString();
    }
    return {
        setCookie,
        getCookie,
        deleteCooke,
        clearAll
    }
}