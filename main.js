import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from '@/App.vue';
import router from '@/router';
import { useSessionStore } from '@/store/session';
import '@/assets/styles/main.css';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

const sessionStore = useSessionStore();
sessionStore.hydrate();

app.mount('#app');
