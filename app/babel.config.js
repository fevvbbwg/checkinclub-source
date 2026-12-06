module.exports = {
    presets: ['babel-preset-expo'],
    plugins: [
        [
            'module-resolver',
            {
                alias: {
                    '@': './src',
                    '@/assets': './assets',
                    '@components': './src/components',
                    '@services': './src/services',
                    '@store': './src/store',
                    '@hooks': './src/hooks',
                    '@types': './src/types',
                    '@utils': './src/utils',
                    '@styles': './src/styles',
                }
            }
        ]
    ]
}
