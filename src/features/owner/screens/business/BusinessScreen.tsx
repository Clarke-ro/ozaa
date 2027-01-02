import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { Location } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { AddDashed, FilterChipBar, ListCard, toast } from '../../kit';
import { SectionHead } from '../dashboard/SectionHead';
import { useServicesPanel } from '../services/ServicesPanel';
import { SocialsContent } from '../socials/SocialsContent';
import { BusinessDetails } from './BusinessDetails';
import { ClosedDays } from './ClosedDays';
import { HoursSection } from './HoursSection';
import { hoursOn } from './hoursForm';
import { LocationCard } from './LocationCard';
import { LocationDetails } from './LocationDetails';
import { LocationEditor } from './LocationEditor';
import { TaxSection } from './TaxSection';

type BusinessTab = 'details' | 'services' | 'socials';

function initialTab(param: string | undefined, isOwner: boolean): BusinessTab {
  if (param === 'services' || param === 'socials') return param;
  return isOwner ? 'details' : 'services';
}

export function BusinessScreen() {
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId);
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const switchVenue = useOwnerSession((state) => state.switchVenue);
  const isOwner = role === 'owner';
  const params = useLocalSearchParams<{ add?: string; tab?: string }>();
  const [pickedTab, setPickedTab] = useState<BusinessTab>(() => initialTab(params.tab, isOwner));
  const tab: BusinessTab = !isOwner && pickedTab === 'details' ? 'services' : pickedTab;
  // On wide screens, Services & Wi-Fi and Social links live directly in the Settings side-panel.
  const showSubTabs = !wide || !isOwner || Boolean(params.tab);

  const data = useQuery({
    queryKey: ownerKeys.business(),
    queryFn: () => api.ownerGetBusiness(),
    enabled: isOwner && tab === 'details',
  });
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId ?? ''),
    queryFn: () => api.ownerGetVenue(venueId ?? ''),
    enabled: isOwner && tab === 'details' && Boolean(venueId),
  });
  const servicesPanel = useServicesPanel(venueId ?? '', tab === 'services');

  const [editing, setEditing] = useState<Location | null | undefined>(
    isOwner && params.add === '1' ? null : undefined,
  );
  const locations = data.data?.locations ?? [];
  const business = data.data?.business;
  const current = locations.find((l) => l.id === venueId);
  const hours = hoursOn(venue.data?.hours, new Date());
  const todayLabel = hours
    ? t('ownerBusiness.openToday', { hours })
    : t('ownerBusiness.closedToday');

  const tabOptions: { id: BusinessTab; label: string }[] = [
    ...(isOwner ? [{ id: 'details' as const, label: t('ownerBusiness.tabs.details') }] : []),
    { id: 'services', label: t('ownerBusiness.tabs.services') },
    { id: 'socials', label: t('ownerBusiness.tabs.socials') },
  ];

  return (
    <OwnerPage title={t('owner.business')} footer={servicesPanel.footer}>
      {showSubTabs ? (
        <FilterChipBar<BusinessTab>
          label={t('ownerBusiness.tabs.label')}
          value={tab}
          onChange={setPickedTab}
          options={tabOptions}
        />
      ) : null}

      {tab === 'details' ? (
        <DeskWait loading={data.isPending} error={data.isError} onRetry={() => void data.refetch()}>
          {business ? (
            <BusinessDetails
              key={business.name}
              business={business}
              tax={venue.data ? <TaxSection venue={venue.data} tin={business.tin ?? null} /> : null}
            />
          ) : null}

          <View style={styles.list}>
            <SectionHead
              title={t('ownerBusiness.locationsLabel')}
              badge={String(locations.length)}
              badgeTone="neutral"
            />
            <ListCard>
              {locations.map((location) => (
                <LocationCard
                  key={location.id}
                  location={location}
                  active={location.id === venueId}
                  today={location.id === venueId && venue.data ? todayLabel : undefined}
                  onEdit={() => setEditing(location)}
                  onSwitch={() => {
                    switchVenue(location.id);
                    toast.success(t('ownerBusiness.switched', { name: location.name }));
                  }}
                />
              ))}
            </ListCard>
            <AddDashed label={t('ownerBusiness.addLocation')} onPress={() => setEditing(null)} />
          </View>
          {current ? <LocationDetails key={current.id} location={current} /> : null}
          {venue.data ? (
            <>
              <HoursSection key={venue.data.id} venue={venue.data} />
              <ClosedDays venue={venue.data} />
            </>
          ) : null}
        </DeskWait>
      ) : null}

      {tab === 'services' ? servicesPanel.body : null}

      {tab === 'socials' ? <SocialsContent venueId={venueId ?? ''} /> : null}

      {isOwner && editing !== undefined ? (
        <LocationEditor
          key={editing?.id ?? 'new'}
          location={editing}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  list: { gap: tokens.owner.controls.listGap },
});
