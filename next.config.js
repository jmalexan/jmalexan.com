/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'export',
    trailingSlash: true,
    images: {
        deviceSizes: require('./src/libs/image-widths.json'),
        imageSizes: [],
    },
}

module.exports = nextConfig
