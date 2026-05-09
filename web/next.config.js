/** @type {import('next').NextConfig} */
const nextConfig = {
    transpilePackages: ["@photoshots/core"],
    images: {
        domains: [
            "via.placeholder.com",
            "loremflickr.com",
            "picsum.photos"
        ]
    }
}

module.exports = nextConfig
