"use client";

import {CONTRACT_ADDRESS, CONTRACT_ABI, BLOCK_CONTRACT_ADDRESS} from '@/constants';
import { useReadContract, useAccount, useWriteContract, usePublicClient } from "wagmi";
import {isAddressEqual, type Address, parseAbiItem} from 'viem';

/* UI components */
import { Badge } from '@/components/ui/badge';
import {useEffect, useCallback, useState} from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

/* React components */
import AdminPanel from "@/components/AdminPanel";
import VoterPanel from "@/components/VoterPanel";

type workflowStatusType =
    | "startProposalsRegistering"
    | "endProposalsRegistering"
    | "startVotingSession"
    | "endVotingSession"
    | "tallyVotes";
type Proposal = {
    id: bigint;
    description:string;
    voteCount: bigint;
};

const WORKFLOW_LABELS = [
    'RegisteringVoters',
    'ProposalsRegistrationStarted',
    'ProposalsRegistrationEnded',
    'VotingSessionStarted',
    'VotingSessionEnded',
    'VotesTallied',
] as const;

export default function Voting() {
    const publicClient = usePublicClient();
    const { address: connectedAddress } = useAccount();
    const { writeContractAsync } = useWriteContract();
    const [isVoter, setIsVoter] = useState(false);

    if (!publicClient) throw new Error("No public client");

    useEffect(() => {
        (async () => {
            if (!connectedAddress) {setIsVoter(false); return; }
            const logs = await publicClient.getLogs({
                address: CONTRACT_ADDRESS,
                event: parseAbiItem("event VoterRegistered(address voterAddress)"),
                fromBlock: BLOCK_CONTRACT_ADDRESS,
            });

            setIsVoter(logs.some(l => isAddressEqual(l.args.voterAddress as Address, connectedAddress as Address)));
        })();
    }, [publicClient, connectedAddress]);

    const { data: owner } = useReadContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'owner',
    });

    const { data: voterInfos } = useReadContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'getVoter',
        args: [connectedAddress as Address],
        account: connectedAddress as Address,
        query: { enabled: Boolean(connectedAddress && isVoter) },
    });

    const { data: status, refetch: refetchStatus } = useReadContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'workflowStatus',
    });

    const { data: proposalsByVoter } = useReadContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'proposalsByVoter',
        args: [connectedAddress as Address],
        query: { enabled: Boolean(connectedAddress) },
    });

    const { data: winningProposalID } = useReadContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: 'winningProposalID',
    });

    const isOwner = connectedAddress && owner ? isAddressEqual(connectedAddress as Address, owner as Address) : false;
    const hasVoted = Boolean((voterInfos)?.hasVoted);

    const [proposals, setProposals] = useState<Proposal[]>([]);

    useEffect(() => {
        (async () => {
            const logs = await publicClient.getLogs({
                address: CONTRACT_ADDRESS,
                event: parseAbiItem('event ProposalRegistered(uint256 proposalId)'),
                fromBlock: BLOCK_CONTRACT_ADDRESS,
            });

            if (!connectedAddress || !isVoter || !logs?.length) return;

            const proposalIds: bigint[] = logs
                .map((l) => l.args?.proposalId)
                .filter((x) => x !== undefined)
                .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));

            const fetchedProposals: Proposal[] = [];
            for (const id of proposalIds) {
                const {description, voteCount} = await publicClient.readContract({
                    address: CONTRACT_ADDRESS,
                    abi: CONTRACT_ABI,
                    functionName: 'getOneProposal',
                    account: connectedAddress as Address,
                    args: [BigInt(id)],
                });

                fetchedProposals.push({id, description, voteCount});
            }
            setProposals(fetchedProposals);
        })();
    }, [status, publicClient, connectedAddress, isVoter]);

    const updateWorkflow = useCallback(async (ws: workflowStatusType): Promise<TxHash> => {
        const hash = await writeContractAsync({ address: CONTRACT_ADDRESS, abi: CONTRACT_ABI, functionName: ws });
        await publicClient.waitForTransactionReceipt({ hash })
        await refetchStatus();
        return hash;
    }, [writeContractAsync, publicClient, refetchStatus]);

    type TxHash = `0x${string}`;

    const addVoter = useCallback((addr: Address): Promise<TxHash> => {
        return writeContractAsync({
            address: CONTRACT_ADDRESS,
            abi: CONTRACT_ABI,
            functionName: "addVoter",
            args: [addr],
        });
    }, [writeContractAsync]);

    const addProposal = useCallback((desc: string): Promise<TxHash> => {
        return writeContractAsync({
            address: CONTRACT_ADDRESS,
            abi: CONTRACT_ABI,
            functionName: "addProposal",
            args: [desc],
        });
    }, [writeContractAsync]);

    const setVote = useCallback((id: bigint): Promise<TxHash> => {
        return writeContractAsync({
            address: CONTRACT_ADDRESS,
            abi: CONTRACT_ABI,
            functionName: "setVote",
            args: [id],
        });
    }, [writeContractAsync]);

    return (
        <div className="space-y-6">
            <div className="text-sm text-muted-foreground">
                <div className="flex flex-row items-center justify-between">
                    <div className="flex gap-4 flex-wrap">
                        <Badge variant={isOwner ? 'default' : 'outline'}>
                            Role: {isOwner ? 'Admin (Owner)' : isVoter ? 'Voter' : 'Guest'}
                        </Badge>
                        {isVoter && (
                            <Badge variant="outline">Number of propositions registered: {proposalsByVoter?.toString()}/3</Badge>
                        )}
                        {isVoter && (
                            <Badge variant="outline">Has voted: {hasVoted ? 'yes' : 'no'}</Badge>
                        )}
                    </div>
                    <Badge variant="secondary">
                        {status === undefined ? '…' : WORKFLOW_LABELS[Number(status)]}
                    </Badge>
                </div>
            </div>

            {isOwner && (
                <AdminPanel
                    status={Number(status ?? 0)}
                    winningProposalID={winningProposalID}
                    workflowStatusAction={updateWorkflow}
                    addVoterAction={addVoter}
                />
            )}

            {isVoter && (
                <VoterPanel
                    status={Number(status ?? 0)}
                    proposals={proposals}
                    hasVoted={hasVoted}
                    proposalsByVoter={proposalsByVoter}
                    addProposalAction={addProposal}
                    voteAction={setVote}
                    winningProposalID={winningProposalID}
                />
            )}

            {isVoter && status === 2 && proposals.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>
                            Liste des propositions
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {proposals.map((p) => (
                            <div key={p.id.toString()}>
                                #{p.id.toString()} — {p.description}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}