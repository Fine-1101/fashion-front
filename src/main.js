import { createApp } from 'vue'
import 'element-plus/dist/index.css'
import './styles/main.css'
import App from './App.vue'
import router from './router/index.js'
createApp(App).use(router).mount('#app')
