import { watchThreads } from './threads.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
watchThreads(browserAPI, new Set(__IAMREAL_TEST_ACCOUNTS__));
