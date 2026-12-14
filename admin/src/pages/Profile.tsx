import React, { useEffect, useState } from 'react';
import { Loader2, Save, ShieldCheck, User as UserIcon } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';

export const Profile: React.FC = () => {
  const { user, updateProfile, changePassword } = useAuth();

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChanging, setIsChanging] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setBio(user.bio ?? '');
    setAvatar(user.avatar ?? '');
  }, [user]);

  const handleProfileSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await updateProfile({ name, bio, avatar: avatar || '' });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error('The new passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Use at least 8 characters');
      return;
    }

    setIsChanging(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change password');
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Your profile</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Signed in as {user?.email} · role {user?.role}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleProfileSubmit} className="card p-6">
          <div className="mb-4 flex items-center gap-2">
            <UserIcon className="h-5 w-5 text-primary-600" />
            <h2 className="font-medium text-gray-900 dark:text-gray-100">Details</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="profile-name">
                Name
              </label>
              <input
                id="profile-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={100}
                required
              />
            </div>

            <div>
              <label className="label" htmlFor="profile-avatar">
                Avatar URL
              </label>
              <input
                id="profile-avatar"
                className="input"
                value={avatar}
                onChange={(event) => setAvatar(event.target.value)}
                placeholder="https://res.cloudinary.com/…"
              />
            </div>

            <div>
              <label className="label" htmlFor="profile-bio">
                Bio
              </label>
              <textarea
                id="profile-bio"
                className="input min-h-[96px]"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={500}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary mt-5" disabled={isSaving}>
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save changes
          </button>
        </form>

        <form onSubmit={handlePasswordSubmit} className="card p-6">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary-600" />
            <h2 className="font-medium text-gray-900 dark:text-gray-100">Password</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="current-password">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                className="input"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <div>
              <label className="label" htmlFor="new-password">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                className="input"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                At least 8 characters, with upper case, lower case and a number.
              </p>
            </div>

            <div>
              <label className="label" htmlFor="confirm-password">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
          </div>

          <button type="submit" className="btn-primary mt-5" disabled={isChanging}>
            {isChanging ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Update password
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
