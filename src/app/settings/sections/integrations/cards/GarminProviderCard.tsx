'use client';

import * as React from 'react';
import { Activity, ExternalLink, Unplug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useConfirmDialog } from '@/lib/hooks/useConfirmDialog';
import { ProviderCardShell } from '../shared/ProviderCardShell';
import { CollapsibleSubSection } from '../shared/CollapsibleSubSection';
import type { IntegrationStatus } from '../shared/useIntegrationStatus';

interface Props {
  status: IntegrationStatus | null;
  onChange: () => void | Promise<void>;
}

export function GarminProviderCard({ status, onChange }: Props) {
  const [apiKey, setApiKey] = React.useState('');
  const [connecting, setConnecting] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const { confirm, dialogProps } = useConfirmDialog();
  const connected = !!status?.garmin.connected;

  const handleConnect = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!apiKey.trim() || connecting) return;
    setConnecting(true);
    try {
      const response = await fetch('/api/integrations/garmin/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        toast({
          title: body?.error || 'Could not connect Garmin',
          variant: 'destructive',
        });
        return;
      }
      setApiKey('');
      toast({ title: 'Garmin connected for read-only steps', variant: 'success' });
      await onChange();
    } catch {
      toast({ title: 'Could not connect Garmin. Please try again.', variant: 'destructive' });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    const ok = await confirm(
      'Disconnect Garmin?',
      'Prism will stop reading your steps. This does not change or delete anything in Garmin Connect.',
    );
    if (!ok) return;
    setDisconnecting(true);
    try {
      const response = await fetch('/api/integrations/garmin/disconnect', { method: 'DELETE' });
      if (!response.ok) {
        toast({ title: 'Could not disconnect Garmin', variant: 'destructive' });
        return;
      }
      toast({ title: 'Garmin disconnected', variant: 'success' });
      await onChange();
    } catch {
      toast({ title: 'Could not disconnect Garmin', variant: 'destructive' });
    } finally {
      setDisconnecting(false);
    }
  };

  const keyForm = (
    <form onSubmit={handleConnect} className="space-y-3">
      {!connected && (
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>
            Open the{' '}
            <a
              href="https://connect.garmin.com/app/settings/personalApiToken"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              Garmin Personal API Key page
              <ExternalLink className="ml-1 inline h-3 w-3" />
            </a>{' '}
            and sign in to Garmin yourself.
          </li>
          <li>Select <strong>Create Key</strong>, accept Garmin&apos;s terms, and choose an expiration.</li>
          <li>Copy the key when Garmin shows it; it is displayed only once.</li>
        </ol>
      )}
      <p className="text-xs text-muted-foreground">
        Your key is encrypted in Prism. Prism exchanges it for a temporary token, then makes
        only a read-only request for today&apos;s steps.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          placeholder={connected ? 'Paste a replacement Personal API key' : 'Paste Garmin Personal API key'}
          autoComplete="off"
          spellCheck={false}
          aria-label="Garmin Personal API key"
        />
        <Button type="submit" disabled={connecting || !apiKey.trim()}>
          {connecting ? 'Connecting…' : connected ? 'Replace key' : 'Connect Garmin'}
        </Button>
      </div>
    </form>
  );

  return (
    <>
      <ProviderCardShell
        id="garmin"
        name="Garmin"
        icon={<Activity className="h-6 w-6 text-slate-500" aria-hidden="true" />}
        status={connected ? 'connected' : 'disconnected'}
        description="Personal API · read-only daily steps"
      >
        {connected ? (
          <CollapsibleSubSection
            id="garmin-connection"
            label="Connection"
            summary="Connected · Prism only reads daily steps"
          >
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Prism requests a short-lived access token and reads today&apos;s step count. It
                never writes or deletes Garmin data. If your key expires, create a new one and
                reconnect here.
              </p>
              {keyForm}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDisconnect}
                disabled={disconnecting}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Unplug className="h-4 w-4 mr-2" />
                {disconnecting ? 'Disconnecting…' : 'Disconnect Garmin'}
              </Button>
            </div>
          </CollapsibleSubSection>
        ) : (
          <CollapsibleSubSection
            id="garmin-setup"
            label="Set up read-only access"
            summary="Create a Personal API key for your Garmin account"
            defaultOpen
          >
            {keyForm}
          </CollapsibleSubSection>
        )}
      </ProviderCardShell>
      <ConfirmDialog {...dialogProps} />
    </>
  );
}
