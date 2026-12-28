import { zodResolver } from '@hookform/resolvers/zod';
import { LogOut } from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { PageHeader, TextField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useAppMutation } from '@/hooks/useData';
import { profileSchema } from '@/schemas';
import { Api } from '@/services/endpoints';
import type { UserProfile } from '@/types';

type Values = z.infer<typeof profileSchema>;

export default function Profile() {
  const { me, setProfile, logout } = useAuth();
  const profile = me!.profile;
  const { register, handleSubmit, watch, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: profile.displayName, photoURL: profile.photoURL },
  });
  const photo = watch('photoURL');
  const save = useAppMutation<Values, UserProfile>((v) => Api.updateProfile(v), 'Profile updated', setProfile);

  return (
    <>
      <PageHeader title="Profile" description="Your name and picture. Only you can see and change this." />
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardHeader><CardTitle>Personal details</CardTitle><CardDescription>Signed in as {profile.email}</CardDescription></CardHeader>
          <CardContent>
            <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
              <div className="flex items-center gap-4">
                {photo && /^https:\/\/\S+$/.test(photo)
                  ? <img src={photo} alt="Profile preview" referrerPolicy="no-referrer" className="h-16 w-16 rounded-full object-cover" />
                  : <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-2xl font-semibold text-white" aria-hidden>{profile.displayName.slice(0, 1).toUpperCase()}</span>}
                <p className="text-sm text-muted-foreground">Paste a link to an image to use as your picture. File uploads are not supported.</p>
              </div>
              <TextField id="p-name" label="Name" autoComplete="name" error={errors.displayName?.message} {...register('displayName')} />
              <TextField id="p-email" label="Email" value={profile.email} readOnly disabled hint="Your email is managed by your sign-in provider." />
              <TextField id="p-photo" label="Profile image URL" placeholder="https://…" error={errors.photoURL?.message} {...register('photoURL')} />
              <div className="flex justify-end"><Button type="submit" disabled={!isDirty || save.isPending}>{save.isPending ? 'Saving…' : 'Save changes'}</Button></div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Session</CardTitle><CardDescription>Logging out clears all cached financial data from this browser.</CardDescription></CardHeader>
          <CardContent><Button variant="outline" onClick={() => void logout()}><LogOut className="h-4 w-4" /> Log out</Button></CardContent>
        </Card>
      </div>
    </>
  );
}
