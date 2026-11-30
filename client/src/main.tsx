import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Toaster} from 'sonner';
import App from './App';
import './index.css';
const query=new QueryClient({defaultOptions:{queries:{staleTime:12000,retry:1,refetchOnWindowFocus:false}}});
createRoot(document.getElementById('root')!).render(<React.StrictMode><QueryClientProvider client={query}><BrowserRouter><App/></BrowserRouter><Toaster richColors position="top-right"/></QueryClientProvider></React.StrictMode>);
