import type { ChannelId, CityInfo } from '../types';
import { CHANNELS, channelTitle, railLabel } from '../channels';

interface ChannelRailProps {
  channelId: ChannelId;
  storyNumber: number;
  storyCount: number;
  edition: CityInfo;
  counts: Record<ChannelId, number>;
  onOpenChannels: () => void;
  onSelectChannel: (channelId: ChannelId) => void;
}

export function ChannelRail({
  channelId,
  storyNumber,
  storyCount,
  edition,
  counts,
  onOpenChannels,
  onSelectChannel,
}: ChannelRailProps) {
  const channelIndex = Math.max(0, CHANNELS.findIndex((c) => c.id === channelId));
  const total = CHANNELS.length;
  return (
    <footer className="rail">
      <button
        type="button"
        className="rail-channel"
        onClick={onOpenChannels}
        aria-label={`Channel ${channelIndex + 1} of ${total}: ${channelTitle(channelId, edition)}. Open channel list.`}
      >
        <span className="rail-channel-kicker">
          CH {String(channelIndex + 1).padStart(2, '0')} / {total}
        </span>
        <span className="rail-channel-name">{railLabel(channelId, edition)}</span>
      </button>

      <nav className="rail-dots" aria-label="News channels">
        {CHANNELS.map((channel, index) => {
          const active = index === channelIndex;
          return (
            <button
              key={channel.id}
              type="button"
              className={`rail-dot ${active ? 'is-active' : ''}`}
              aria-label={`${channelTitle(channel.id, edition)} — ${counts[channel.id] ?? 0} stories${
                active ? ', current channel' : ''
              }`}
              aria-current={active ? 'true' : undefined}
              onClick={() => onSelectChannel(channel.id)}
            >
              <span aria-hidden="true" />
            </button>
          );
        })}
      </nav>

      <div className="rail-story" aria-label={storyCount > 0 ? `Story ${storyNumber} of ${storyCount}` : 'No stories'}>
        <span className="rail-story-kicker">STORY</span>
        <span className="rail-story-count">
          {storyCount > 0 ? `${String(storyNumber).padStart(2, '0')}/${String(storyCount).padStart(2, '0')}` : '—/—'}
        </span>
      </div>
    </footer>
  );
}
