import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { RequireRole } from './components/RequireRole';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Posts } from './pages/Posts';
import { CreatePost } from './pages/CreatePost';
import { CreatePage } from './pages/CreatePage';
import { Pages } from './pages/Pages';
import { Categories } from './pages/Categories';
import { Media } from './pages/Media';
import { Users } from './pages/Users';
import { Settings } from './pages/Settings';
import { Profile } from './pages/Profile';
import { NotFound } from './pages/NotFound';

const App: React.FC = () => (
  <ErrorBoundary>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-gray-50 transition-colors dark:bg-gray-900">
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: { background: '#363636', color: '#fff', borderRadius: '8px' },
                success: { duration: 3000 },
              }}
            />

            <Routes>
              <Route path="/login" element={<Login />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<Dashboard />} />

                  <Route path="/posts" element={<Posts />} />
                  <Route path="/posts/create" element={<CreatePost />} />
                  <Route path="/posts/edit/:id" element={<CreatePost />} />

                  <Route path="/pages/create" element={<CreatePage />} />
                  <Route path="/pages/edit/:id" element={<CreatePage />} />
                  <Route path="/pages" element={<Pages />} />
                  <Route path="/media" element={<Media />} />
                  <Route path="/profile" element={<Profile />} />

                  {/* Sections the API restricts to a minimum role. */}
                  <Route element={<RequireRole minRole="editor" />}>
                    <Route path="/categories" element={<Categories />} />
                  </Route>
                  <Route element={<RequireRole minRole="admin" />}>
                    <Route path="/users" element={<Users />} />
                    <Route path="/settings" element={<Settings />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </ErrorBoundary>
);

export default App;
