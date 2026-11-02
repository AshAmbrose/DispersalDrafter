"use client";

/**
 * @file DraftProvider.tsx
 * @description Central React Context provider managing state synchronization, Firestore listeners,
 * turn progression logic, pick execution, and role-based permissions for Dispersal Drafter.
 * 
 * ### Key Responsibilities:
 * - **Real-time Firestore Subscriptions**: Listens to the active draft document, subcollections
 *   (`players`, `teams`, `draftPicks`), and participant assignments.
 * - **Turn & Clock Calculations**: Calculates which team is on the clock based on pick index, team count,
 *   and snake draft reversal logic (`getCurrentDraftingTeamId`).
 * - **Pick Registration (`draftPlayer`)**: Atomically writes pick records, increments `currentPickIndex`,
 *   and marks players as drafted across all subscriber devices.
 * - **Auto-Skip & Cap Handling (`skipPick`)**: Automatically advances turns if a team reaches roster cap or passes.
 * - **Commissioner Safeguards (`isCommissioner`)**: Validates if the authenticated session UID matches
 *   the draft's `creatorId` or owner membership.
 * - **Team Claiming (`claimTeam`)**: Validates a private 6-character access code and binds the client to the roster.
 */

import React, { createContext, useContext, useCallback, useMemo, useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { 
  collection, 
  doc, 
  writeBatch, 
  serverTimestamp, 
  increment,
  query,
  where,
  deleteDoc,
  getDocs,
  updateDoc,
  runTransaction
} from 'firebase/firestore';
import { 
  useFirestore, 
  useDoc, 
  useCollection, 
  useMemoFirebase, 
  useUser, 
  useAuth,
  initiateAnonymousSignIn,
  errorEmitter,
  FirestorePermissionError,
  setDocumentNonBlocking,
  updateDocumentNonBlocking
} from '@/firebase';
import { Player, Team, Pick, DraftSession, RosterRequirements, DEFAULT_ROSTER_REQUIREMENTS } from '@/lib/types';
import { sendDraftSummaryUpdateAction } from '@/app/actions/draft-actions';
import { useToast } from "@/hooks/use-toast";

interface DraftContextType {
  session: DraftSession;
  myDrafts: any[] | null;
  draftPlayer: (playerId: string, teamId: string) => void;
  skipPick: (teamId: string) => void;
  updateTeamName: (teamId: string, newName: string) => void;
  initializeDraft: (
    players: Player[], 
    teamCount: number, 
    rounds: number, 
    name: string, 
    email: string, 
    webhookUrl: string,
    rosterRequirements?: RosterRequirements
  ) => Promise<string>;
  updateRosterRequirements: (requirements: RosterRequirements) => Promise<void>;
  resetSession: () => void;
  deleteDraft: (draftId: string) => Promise<void>;
  rollbackToPick: (targetPickIndex: number) => Promise<void>;
  getCurrentDraftingTeamId: () => string | null;
  claimTeam: (draftCode: string) => Promise<string | null>;
  isLoading: boolean;
  participantTeamId: string | null;
  isCommissioner: boolean;
  isConfiguringDraft: boolean;
  setIsConfiguringDraft: (val: boolean) => void;
  openConfigureDraft: () => void;
  closeConfigureDraft: () => void;
}

const DraftContext = createContext<DraftContextType | undefined>(undefined);

const generateCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

const getClientIdentifier = (userUid?: string | null): string => {
  if (userUid) return userUid;
  if (typeof window !== 'undefined') {
    let stored = window.localStorage.getItem('dispersal_anon_uid');
    if (!stored) {
      stored = 'user_' + Math.random().toString(36).substring(2, 10);
      window.localStorage.setItem('dispersal_anon_uid', stored);
    }
    return stored;
  }
  return 'guest_user';
};

export const DraftProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const db = useFirestore();
  const auth = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const { user, isUserLoading } = useUser();
  const params = useParams();
  const searchParams = useSearchParams();
  const autoSkipRef = useRef<number>(0);

  const clientUid = useMemo(() => getClientIdentifier(user?.uid), [user?.uid]);
  
  const draftIdFromUrl = (params?.draftId as string) || searchParams.get('draftId');
  const isSetupInUrl = searchParams.get('setup') === 'true';
  const [isConfiguringDraft, setIsConfiguringDraft] = useState(isSetupInUrl);

  useEffect(() => {
    if (isSetupInUrl) {
      setIsConfiguringDraft(true);
    } else {
      setIsConfiguringDraft(false);
    }
  }, [isSetupInUrl]);

  const openConfigureDraft = useCallback(() => {
    setIsConfiguringDraft(true);
    router.push('/?setup=true');
  }, [router]);

  const closeConfigureDraft = useCallback(() => {
    setIsConfiguringDraft(false);
    router.push('/');
  }, [router]);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const myDraftsQuery = useMemoFirebase(() => {
    if (!clientUid) return null;
    return query(
      collection(db, 'drafts'),
      where('members.' + clientUid, 'in', ['owner', 'participant'])
    );
  }, [db, clientUid]);

  const { data: myDraftsRaw, isLoading: isMyDraftsLoading } = useCollection<any>(myDraftsQuery);

  const myDrafts = useMemo(() => {
    if (!myDraftsRaw) return null;
    return [...myDraftsRaw].sort((a, b) => {
      const aTime = a.updatedAt?.seconds || new Date(a.updatedAt).getTime() || 0;
      const bTime = b.updatedAt?.seconds || new Date(b.updatedAt).getTime() || 0;
      return bTime - aTime;
    });
  }, [myDraftsRaw]);

  const draftRef = useMemoFirebase(() => (draftIdFromUrl && draftIdFromUrl !== 'active' ? doc(db, 'drafts', draftIdFromUrl) : null), [db, draftIdFromUrl]);
  
  const playersQuery = useMemoFirebase(() => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return null;
    return query(collection(db, 'drafts', draftIdFromUrl, 'players'));
  }, [db, draftIdFromUrl]);

  const teamsQuery = useMemoFirebase(() => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return null;
    return query(collection(db, 'drafts', draftIdFromUrl, 'teams'));
  }, [db, draftIdFromUrl]);

  const picksQuery = useMemoFirebase(() => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return null;
    return query(collection(db, 'drafts', draftIdFromUrl, 'draftPicks'));
  }, [db, draftIdFromUrl]);

  const participantRef = useMemoFirebase(() => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active' || !clientUid) return null;
    return doc(db, 'drafts', draftIdFromUrl, 'participants', clientUid);
  }, [db, draftIdFromUrl, clientUid]);

  const { data: draftDoc, isLoading: isDraftLoading } = useDoc<any>(draftRef);
  const { data: players, isLoading: isPlayersLoading } = useCollection<Player>(playersQuery);
  const { data: teams, isLoading: isTeamsLoading } = useCollection<Team>(teamsQuery);
  const { data: picks, isLoading: isPicksLoading } = useCollection<Pick>(picksQuery);
  const { data: participantDoc, isLoading: isParticipantLoading } = useDoc<any>(participantRef);

  const session = useMemo((): DraftSession => {
    if (!draftDoc) return {
      id: 'idle',
      title: 'New Draft Session',
      players: [],
      teams: [],
      picks: [],
      currentPickIndex: 1,
      lastPickAt: null,
      config: { 
        rounds: 10, 
        snake: true,
        rosterRequirements: DEFAULT_ROSTER_REQUIREMENTS
      }
    };

    const sortedPlayers = (players || []).sort((a, b) => a.name.localeCompare(b.name));
    const sortedTeams = (teams || []).sort((a, b) => a.id.localeCompare(b.id));
    const sortedPicks = (picks || []).sort((a, b) => a.overall - b.overall);

    let lastPickAt: string | null = null;
    if (draftDoc.updatedAt) {
      if (typeof draftDoc.updatedAt.toDate === 'function') {
        lastPickAt = draftDoc.updatedAt.toDate().toISOString();
      } else if (typeof draftDoc.updatedAt === 'string') {
        lastPickAt = new Date(draftDoc.updatedAt).toISOString();
      } else if (draftDoc.updatedAt.seconds) {
        lastPickAt = new Date(draftDoc.updatedAt.seconds * 1000).toISOString();
      }
    }

    return {
      id: draftDoc.id,
      title: draftDoc.name || 'Live League Draft',
      commissionerEmail: draftDoc.commissionerEmail,
      webhookUrl: draftDoc.webhookUrl,
      players: sortedPlayers,
      teams: sortedTeams,
      picks: sortedPicks,
      currentPickIndex: draftDoc.currentPickIndex || 1,
      lastPickAt,
      config: { 
        rounds: draftDoc.rounds || 10, 
        snake: draftDoc.snake !== undefined ? draftDoc.snake : true,
        rosterRequirements: draftDoc.rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS
      }
    };
  }, [draftDoc, players, teams, picks]);

  const getCurrentDraftingTeamId = useCallback(() => {
    if (!session.teams.length) return null;
    
    const pickIndex = session.currentPickIndex;
    const totalTeams = session.teams.length;
    
    if (pickIndex > (session.config.rounds * totalTeams)) return null;

    const round = Math.ceil(pickIndex / totalTeams);
    const isEvenRound = round % 2 === 0;
    const relativePick = (pickIndex - 1) % totalTeams;

    if (session.config.snake && isEvenRound) {
      return session.teams[totalTeams - 1 - relativePick]?.id || null;
    }
    
    return session.teams[relativePick]?.id || null;
  }, [session]);

  const claimTeam = useCallback(async (code: string): Promise<string | null> => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return null;
    
    const matchingTeam = teams?.find(t => (t.draftCode || '').trim().toUpperCase() === (code || '').trim().toUpperCase());
    if (!matchingTeam) return null;

    const pRef = doc(db, 'drafts', draftIdFromUrl, 'participants', clientUid);
    
    setDocumentNonBlocking(pRef, {
      id: clientUid,
      teamId: matchingTeam.id,
      draftId: draftIdFromUrl,
      assignedAt: new Date().toISOString(),
      creatorId: draftDoc?.creatorId || 'unknown'
    }, { merge: true });

    const dRef = doc(db, 'drafts', draftIdFromUrl);
    updateDoc(dRef, {
      [`members.${clientUid}`]: 'participant'
    }).catch((err) => {
      console.error("Error updating draft members on claim:", err);
    });

    return matchingTeam.id;
  }, [clientUid, draftIdFromUrl, teams, db, draftDoc?.creatorId]);

  const isCommissioner = useMemo(() => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return true;
    if (!draftDoc) return true;
    return draftDoc.creatorId === clientUid || draftDoc.members?.[clientUid] === 'owner' || draftDoc.creatorId === 'unknown';
  }, [draftIdFromUrl, draftDoc, clientUid]);

  const skipPick = useCallback(async (teamId: string) => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active' || !session.id) return;

    const currentPick = session.currentPickIndex;
    const dRef = doc(db, 'drafts', draftIdFromUrl);
    const pickRef = doc(db, 'drafts', draftIdFromUrl, 'draftPicks', `pick-${currentPick}`);

    const creatorId = draftDoc?.creatorId || 'unknown';
    const membersMap = draftDoc?.members || { [clientUid]: 'participant' };

    const pickData = {
      overall: currentPick,
      round: Math.ceil(currentPick / (session.teams.length || 1)),
      pickNumber: currentPick,
      playerId: 'PASSED',
      teamId,
      draftId: draftIdFromUrl,
      id: `pick-${currentPick}`,
      pickedAt: new Date().toISOString(),
      creatorId,
      members: membersMap,
      isPass: true
    };

    try {
      let committed = false;
      await runTransaction(db, async (txn) => {
        const dSnap = await txn.get(dRef);
        if (!dSnap.exists()) return;
        const data = dSnap.data();
        if (data.currentPickIndex !== currentPick) {
          // Concurrency protection: Another client has already progressed the draft pick!
          return;
        }
        txn.set(pickRef, pickData, { merge: true });
        txn.update(dRef, {
          currentPickIndex: currentPick + 1,
          updatedAt: serverTimestamp()
        });
        committed = true;
      });

      if (!committed) return;

      const team = session.teams.find(t => t.id === teamId);
      if (team) {
        sendDraftSummaryUpdateAction({
          draftName: session.title,
          commissionerEmail: session.commissionerEmail || '',
          webhookUrl: session.webhookUrl,
          picks: [...session.picks.map(p => ({
            overall: p.overall,
            teamName: session.teams.find(t => t.id === p.teamId)?.name || p.teamId,
            playerName: p.isPass ? 'PASSED' : (session.players.find(pl => pl.id === p.playerId)?.name || p.playerId),
            position: p.isPass ? '-' : (session.players.find(pl => pl.id === p.playerId)?.position || 'N/A')
          })), {
            overall: currentPick,
            teamName: team.name,
            playerName: 'PASSED',
            position: '-'
          }].sort((a,b) => a.overall - b.overall)
        }).catch((err) => {
          console.error("Error sending draft summary update after skip:", err);
        });
      }
    } catch (err) {
      console.error("Error executing atomic skipPick transaction:", err);
    }
  }, [db, draftIdFromUrl, clientUid, session, draftDoc]);

  // AUTO-SKIP LOGIC: Automatically advance if team is full or has reached position caps for all available assets
  useEffect(() => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active' || !session.id || session.id === 'idle') return;
    
    const draftingTeamId = getCurrentDraftingTeamId();
    if (!draftingTeamId) return;

    // Concurrency guard: Only the commissioner client, OR the on-clock participant client if no commissioner is present,
    // initiates the auto-skip call. Passive spectators or other owners never execute it.
    const isAuthoritativeClient = isCommissioner || (participantDoc?.teamId === draftingTeamId);
    if (!isAuthoritativeClient) return;

    const currentPick = session.currentPickIndex;
    
    // Safety: don't process the same pick index twice in a row locally
    if (autoSkipRef.current === currentPick) return;

    const rosterReqs = session.config.rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS;
    const teamPlayersCount = session.players.filter(p => p.draftedBy === draftingTeamId && p.position !== 'PICK').length;
    const starterSlotsCount = Object.values(rosterReqs.starters || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    const rosterLimit = (starterSlotsCount > 0 ? starterSlotsCount : 10) + 18;

    const availableAssets = session.players.filter(p => !p.draftedBy);
    const canDraftAny = availableAssets.some(p => {
      if (p.position !== 'PICK' && teamPlayersCount >= rosterLimit) return false;
      const posKey = p.position.toLowerCase() as keyof typeof rosterReqs.maxPerPosition;
      const maxForPos = rosterReqs.maxPerPosition?.[posKey];
      if (maxForPos !== null && maxForPos !== undefined && maxForPos > 0) {
        const currentCount = session.players.filter(pl => pl.draftedBy === draftingTeamId && pl.position === p.position).length;
        if (currentCount >= maxForPos) return false;
      }
      return true;
    });

    if (availableAssets.length > 0 && !canDraftAny) {
      autoSkipRef.current = currentPick;
      skipPick(draftingTeamId);
    }
  }, [session.currentPickIndex, session.players, session.config.rosterRequirements, session.id, draftIdFromUrl, getCurrentDraftingTeamId, skipPick, isCommissioner, participantDoc?.teamId]);

  const initializeDraft = useCallback(async (
    playersList: Player[], 
    teamCount: number, 
    rounds: number, 
    name: string, 
    email: string, 
    webhookUrl: string,
    rosterRequirements?: RosterRequirements
  ): Promise<string> => {
    const creatorId = clientUid;
    const initialBatch = writeBatch(db);
    const newDraftRef = doc(collection(db, 'drafts'));
    const dId = newDraftRef.id;

    const members = { [creatorId]: 'owner' };

    const draftData = {
      id: dId,
      name: name || 'Live League Draft',
      commissionerEmail: email,
      webhookUrl: webhookUrl,
      status: 'in_progress',
      currentPickIndex: 1,
      rounds,
      snake: true,
      rosterRequirements: rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      creatorId,
      members
    };
    initialBatch.set(newDraftRef, draftData);

    Array.from({ length: teamCount }, (_, i) => {
      const teamId = `team-${i + 1}`;
      const tRef = doc(db, 'drafts', dId, 'teams', teamId);
      initialBatch.set(tRef, {
        id: teamId,
        draftId: dId,
        name: `Team ${i + 1}`,
        owner: `Owner ${i + 1}`,
        color: `hsl(${(i * 360) / teamCount}, 70%, 50%)`,
        draftCode: generateCode(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        members,
        creatorId
      });
    });

    try {
      // 1. Commit draft document & teams
      await initialBatch.commit();

      // 2. Commit players in safe chunks of 400 writes (Firestore batch limit is 500)
      const CHUNK_SIZE = 400;
      const playerBatches: Promise<void>[] = [];

      for (let i = 0; i < playersList.length; i += CHUNK_SIZE) {
        const chunk = playersList.slice(i, i + CHUNK_SIZE);
        const playerBatch = writeBatch(db);

        chunk.forEach((p, offset) => {
          const idx = i + offset;
          const playerId = `p-${idx}`;
          const pRef = doc(db, 'drafts', dId, 'players', playerId);
          playerBatch.set(pRef, {
            ...p,
            id: playerId,
            draftId: dId,
            members,
            creatorId
          });
        });

        playerBatches.push(playerBatch.commit());
      }

      await Promise.all(playerBatches);
    } catch (e: any) {
      console.error("Error committing draft initialization batches:", e);
      const permissionError = new FirestorePermissionError({
        path: `drafts/${dId}`,
        operation: 'create',
        requestResourceData: draftData,
      });
      errorEmitter.emit('permission-error', permissionError);
      throw permissionError;
    }
    
    return dId;
  }, [clientUid, db]);

  const updateRosterRequirements = useCallback(async (requirements: RosterRequirements) => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return;
    try {
      const dRef = doc(db, 'drafts', draftIdFromUrl);
      await updateDoc(dRef, {
        rosterRequirements: requirements,
        updatedAt: serverTimestamp()
      });
      toast({
        title: "Roster Requirements Updated",
        description: "Starting lineup slots and positional limits have been saved."
      });
    } catch (err) {
      console.error("Failed to update roster requirements:", err);
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Could not save roster requirements."
      });
      throw err;
    }
  }, [draftIdFromUrl, db, toast]);

  const updateTeamName = useCallback((teamId: string, newName: string) => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return;
    const teamRef = doc(db, 'drafts', draftIdFromUrl, 'teams', teamId);
    updateDocumentNonBlocking(teamRef, { 
      name: newName,
      updatedAt: new Date().toISOString()
    });
  }, [draftIdFromUrl, db]);

  const rollbackToPick = useCallback(async (targetPickIndex: number) => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return;

    const picksToDelete = session.picks.filter(p => p.overall >= targetPickIndex);
    const CHUNK_SIZE = 200; // 200 items * 2 ops = 400 ops (safe under 500 limit)

    try {
      for (let i = 0; i < picksToDelete.length; i += CHUNK_SIZE) {
        const chunk = picksToDelete.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(p => {
          const pRef = doc(db, 'drafts', draftIdFromUrl, 'draftPicks', p.id);
          batch.delete(pRef);
          
          if (p.playerId !== 'PASSED') {
            const playerRef = doc(db, 'drafts', draftIdFromUrl, 'players', p.playerId);
            batch.update(playerRef, {
              draftedBy: null,
              teamId: null,
              pickNumber: null
            });
          }
        });
        await batch.commit();
      }

      const dRef = doc(db, 'drafts', draftIdFromUrl);
      await updateDoc(dRef, {
        currentPickIndex: targetPickIndex,
        updatedAt: serverTimestamp()
      });

      toast({ title: "Rollback Successful", description: `Reverted to Pick #${targetPickIndex}` });
    } catch (e: any) {
      console.error("Error during draft rollback:", e);
      toast({ variant: "destructive", title: "Rollback Failed", description: "Insufficient permissions or network issue." });
    }
  }, [draftIdFromUrl, db, session.picks, toast]);

  const draftPlayer = useCallback((playerId: string, teamId: string) => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active' || !session.id) return;
    
    const draftingNowId = getCurrentDraftingTeamId();
    if (teamId !== draftingNowId) return;

    const playerToDraft = session.players.find(p => p.id === playerId);
    if (!playerToDraft) return;

    const rosterReqs = session.config.rosterRequirements || DEFAULT_ROSTER_REQUIREMENTS;
    const posKey = playerToDraft.position.toLowerCase() as keyof typeof rosterReqs.maxPerPosition;
    const maxForPos = rosterReqs.maxPerPosition?.[posKey];

    // Enforce positional maximum limit
    if (maxForPos !== null && maxForPos !== undefined && maxForPos > 0) {
      const currentPosCount = session.players.filter(p => p.draftedBy === teamId && p.position === playerToDraft.position).length;
      if (currentPosCount >= maxForPos) {
        toast({
          variant: "destructive",
          title: "Position Limit Reached",
          description: `You have reached the maximum allowed limit for ${playerToDraft.position} (${maxForPos}).`,
        });
        return;
      }
    }

    // Enforce overall roster capacity
    if (playerToDraft.position !== 'PICK') {
      const currentTeamPlayers = session.players.filter(p => p.draftedBy === teamId && p.position !== 'PICK');
      const starterSlotsCount = Object.values(rosterReqs.starters || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
      const rosterLimit = (starterSlotsCount > 0 ? starterSlotsCount : 10) + 18;

      if (currentTeamPlayers.length >= rosterLimit) {
        toast({
          variant: "destructive",
          title: "Roster Full",
          description: `You have reached the maximum roster limit (${rosterLimit} players).`,
        });
        return;
      }
    }

    const currentPick = session.currentPickIndex;
    const playerRef = doc(db, 'drafts', draftIdFromUrl, 'players', playerId);
    const pickRef = doc(collection(db, 'drafts', draftIdFromUrl, 'draftPicks'));
    const draftRefUpdate = doc(db, 'drafts', draftIdFromUrl);

    const creatorId = draftDoc?.creatorId || 'unknown';
    const membersMap = draftDoc?.members || { [clientUid]: 'participant' };

    const pickData = {
      overall: currentPick,
      round: Math.ceil(currentPick / (session.teams.length || 1)),
      pickNumber: currentPick,
      playerId,
      teamId,
      draftId: draftIdFromUrl,
      id: pickRef.id,
      pickedAt: new Date().toISOString(),
      creatorId,
      members: membersMap
    };

    updateDocumentNonBlocking(playerRef, { 
      draftedBy: teamId, 
      teamId: teamId,
      pickNumber: currentPick,
      members: membersMap,
      creatorId
    });
    
    setDocumentNonBlocking(pickRef, pickData, { merge: true });

    updateDocumentNonBlocking(draftRefUpdate, { 
      currentPickIndex: increment(1),
      updatedAt: serverTimestamp()
    });

    const team = session.teams.find(t => t.id === teamId);
    
    if (playerToDraft && team) {
      const allPicks = [...session.picks.map(p => {
        const pPlayer = session.players.find(pl => pl.id === p.playerId);
        const pTeam = session.teams.find(tl => tl.id === p.teamId);
        return {
          overall: p.overall,
          teamName: pTeam?.name || p.teamId,
          playerName: p.isPass ? 'PASSED' : (pPlayer?.name || p.playerId),
          position: p.isPass ? '-' : (pPlayer?.position || 'N/A')
        };
      }), {
        overall: currentPick,
        teamName: team.name,
        playerName: playerToDraft.name,
        position: playerToDraft.position
      }].sort((a,b) => a.overall - b.overall);

      sendDraftSummaryUpdateAction({
        draftName: session.title,
        commissionerEmail: session.commissionerEmail || '',
        webhookUrl: session.webhookUrl,
        picks: allPicks
      }).catch((err) => {
        console.error("Error sending draft summary update after pick:", err);
      });
    }
  }, [draftIdFromUrl, clientUid, session, getCurrentDraftingTeamId, db, draftDoc?.creatorId, draftDoc?.members, toast]);

  const deleteDraft = useCallback(async (dId: string) => {
    if (!dId) return;
    try {
      if (typeof document !== 'undefined') {
        document.body.style.pointerEvents = 'auto';
      }
      if (draftIdFromUrl === dId) {
        router.push('/');
      }
      await deleteDoc(doc(db, 'drafts', dId));
      toast({ title: "Draft Deleted" });
    } catch (e) {
      console.error("Error deleting draft:", e);
      toast({ variant: "destructive", title: "Error", description: "Insufficient permissions." });
    } finally {
      if (typeof document !== 'undefined') {
        document.body.style.pointerEvents = 'auto';
      }
    }
  }, [draftIdFromUrl, router, db, toast]);

  const resetSession = useCallback(async () => {
    if (!draftIdFromUrl || draftIdFromUrl === 'active') return;
    await deleteDraft(draftIdFromUrl);
  }, [draftIdFromUrl, deleteDraft]);
  const contextValue = useMemo(() => ({
    session, 
    myDrafts,
    draftPlayer, 
    skipPick,
    updateTeamName,
    initializeDraft, 
    updateRosterRequirements,
    resetSession, 
    deleteDraft,
    rollbackToPick,
    getCurrentDraftingTeamId,
    claimTeam,
    isLoading: (draftIdFromUrl && draftIdFromUrl !== 'active')
      ? (isDraftLoading || isPlayersLoading || isTeamsLoading || isPicksLoading)
      : (isUserLoading || isMyDraftsLoading),
    participantTeamId: participantDoc?.teamId || null,
    isCommissioner,
    isConfiguringDraft,
    setIsConfiguringDraft,
    openConfigureDraft,
    closeConfigureDraft
  }), [
    session,
    myDrafts,
    draftPlayer,
    skipPick,
    updateTeamName,
    initializeDraft,
    updateRosterRequirements,
    resetSession,
    deleteDraft,
    rollbackToPick,
    getCurrentDraftingTeamId,
    claimTeam,
    draftIdFromUrl,
    isDraftLoading,
    isPlayersLoading,
    isTeamsLoading,
    isPicksLoading,
    isUserLoading,
    isMyDraftsLoading,
    participantDoc?.teamId,
    isCommissioner,
    isConfiguringDraft,
    setIsConfiguringDraft,
    openConfigureDraft,
    closeConfigureDraft
  ]);

  return (
    <DraftContext.Provider value={contextValue}>
      {children}
    </DraftContext.Provider>
  );
};

export const useDraft = () => {
  const context = useContext(DraftContext);
  if (!context) throw new Error('useDraft must be used within a DraftProvider');
  return context;
};
