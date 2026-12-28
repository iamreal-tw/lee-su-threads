import { watchThreads } from './threads.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
watchThreads(browserAPI);
