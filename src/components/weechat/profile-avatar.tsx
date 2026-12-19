import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { profileSymbol } from '@/lib/weechat/profile-avatar';

export function ProfileAvatar({ name, choice = 'initials', photoUrl, small = false }: { name: string; choice?: string; photoUrl?: string | null; small?: boolean }) {
  return <Avatar className={`user-avatar ${small ? 'small-avatar' : ''}`}>
    {choice === 'photo' && photoUrl && <AvatarImage src={photoUrl} alt="" className="object-cover" width={64} height={64} />}
    <AvatarFallback className="profile-avatar-fallback">{profileSymbol(name, choice)}</AvatarFallback>
  </Avatar>;
}