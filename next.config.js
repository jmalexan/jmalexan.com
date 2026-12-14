/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'export',
    allowedDevOrigins: ['home.nasa.lan', '10.0.1.11'],
    trailingSlash: true,
    images: {
        deviceSizes: require('./src/libs/image-widths.json'),
        imageSizes: [],
    },
}

module.exports = nextConfig
