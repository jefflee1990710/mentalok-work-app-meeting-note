/** @module meeting-notes/main */
import {createRoot} from 'react-dom/client';
import {database} from '@mentalok.io/app-sdk/database';
import {system} from '@mentalok.io/app-sdk/system';
import {workflow} from '@mentalok.io/app-sdk/workflow';
import {getTheme,onThemeChange,onLifecycle} from '@mentalok.io/app-sdk/web';
import {App} from './App.js';
import './style.css';
const theme=(value:string)=>{document.documentElement.style.colorScheme=value};
void getTheme().then(theme);
onThemeChange(theme);
createRoot(document.getElementById('root')!).render(<App setUnsaved={system.setUnsaved} db={database} flow={workflow} lifecycle={onLifecycle}/>);
