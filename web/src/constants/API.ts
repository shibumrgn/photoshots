
const prefix = '/api'

export const API = {
    ADMIN_INVITATIONS: prefix + '/admin/invitations',
    ALBUMS: prefix + '/albums',
    ALBUM_DETAIL: (id: string) => `${prefix}/albums/${id}`,
    ALBUM_PIN: (id: string) => `${prefix}/albums/${id}/pin`,
    ALBUM_SHARE: (id: string) => `${prefix}/albums/${id}/share`,
    ACCOUNT: prefix + '/account',
    AUTH_REGISTER: prefix + '/auth/register',
    AUTH_LOGIN: prefix + '/auth/login',
    AUTH_LOGOUT: prefix + '/auth/logout',
    AUTH_ME: prefix + '/auth/me',
    MEDIA: prefix + '/media',
    MEDIA_BULK_SHARE: prefix + '/media/share',
    MEDIA_UPLOADS: prefix + '/media/uploads',
    MEDIA_UPLOADS_BATCH: prefix + '/media/uploads/batch',
    MEDIA_DETAIL: (id: string) => `${prefix}/media/${id}`,
    MEDIA_ABORT: (id: string) => `${prefix}/media/${id}/abort`,
    MEDIA_COMPLETE: (id: string) => `${prefix}/media/${id}/complete`,
    MEDIA_DOWNLOAD: (id: string) => `${prefix}/media/${id}/download`,
    MEDIA_PARTS: (id: string) => `${prefix}/media/${id}/parts`,
    MEDIA_SHARE: (id: string) => `${prefix}/media/${id}/share`
}
