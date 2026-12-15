import {
  useGetCategoriesQuery,
  useDeletePartyMutation,
} from "../../features/party/partyApiSlice";
import { Table } from "../Table/Table";
import { Shimmer } from "../UI/Shimmer";
import type { Column } from "../Table/Table";
import { Badge } from "../UI/Badge";
import { RowActionsMenu } from "../UI/RowActionsMenu";
import { MdDeleteOutline } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

interface Party {
  id: string;
  name: string;
  category: string;
  mobile: string;
  type: string;
  balance: string;
}

interface PartiesTableProps {
  parties: any[];
  isLoading: boolean;
  isError: boolean;
}

// Tolerant field readers — the API may return either the write shape
// (partyName/mobileNo) or a mapped read shape (name/mobileNumber).
const partyName = (p: any): string => p.partyName || p.name || "";
const partyMobile = (p: any): string => p.mobileNo || p.mobileNumber || "";
// partyCatagory is stored as a plain category id (string). Resolve it to the
// category's display name via the categories lookup; fall back to any nested
// object shape the API might return.
const partyCategoryId = (p: any): string =>
  (typeof p.partyCatagory === "string" ? p.partyCatagory : p.partyCatagory?.id) || "";
const partyCategoryName = (p: any, byId: Record<string, string>): string =>
  p.partyCatagory?.catagory ||
  p.partyCatagory?.name ||
  byId[partyCategoryId(p)] ||
  "";

export const PartiesTable: React.FC<PartiesTableProps> = ({
  parties: partiesData,
  isLoading,
  isError,
}) => {
  const navigate = useNavigate();
  const [deleteParty] = useDeletePartyMutation();

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this party? This cannot be undone.")) return;
    try {
      await deleteParty(id).unwrap();
      toast.success("Party deleted");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to delete party");
    }
  };

  const { data: categoriesData } = useGetCategoriesQuery(undefined);
  const categoryById: Record<string, string> = {};
  for (const c of categoriesData?.data || []) {
    categoryById[c.id] = c.name || c.catagory || c.label || "";
  }

  // Filtering/search now happen server-side; render what the server returned.
  const filteredParties = partiesData;

  const parties: Party[] = filteredParties.map((party: any) => ({
    id: party.id || party._id,
    name: partyName(party) || "-",
    category: partyCategoryName(party, categoryById) || "-",
    mobile: partyMobile(party) || "-",
    type: party.partyType === "CUSTOMER" ? "Customer" : "Supplier",
    // Use the running `balance` (+ = to collect, - = to pay) as the single
    // source of truth, matching the Parties totals and the Dashboard.
    balance: `${(Number(party.balance) || 0) >= 0 ? "+" : "-"} ₹${Math.abs(
      Number(party.balance) || 0
    ).toLocaleString("en-IN")}`,
  }));

  const columns: Column<Party>[] = [
    { header: "Party Name", accessor: "name" },
    { header: "Category", accessor: "category" },
    { header: "Mobile Number", accessor: "mobile" },
    {
      header: "Party Type",
      accessor: "type",
      render: (value: string) => (
        <Badge variant={value === "Customer" ? "info" : "success"}>{value}</Badge>
      ),
    },
    {
      header: "Balance",
      accessor: "balance",
      render: (value: string) => (
        <span
          className={`secondary-font ${
            value.startsWith("+") ? "text-green-600" : "text-red-500"
          }`}
        >
          {value}
        </span>
      ),
    },
    {
      header: "",
      accessor: "id",
      render: (_value: string, row: Party) => (
        <RowActionsMenu
          actions={[
            {
              label: "Delete",
              icon: <MdDeleteOutline className="text-base" />,
              danger: true,
              onClick: () => handleDelete(row.id),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="py-4 sm:py-6">
      <h2 className="text-lg primary-font text-gray-900 mb-4">Parties List</h2>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
              {[...Array(6)].map((__, c) => (
                <Shimmer key={c} className="h-5 rounded col-span-1" />
              ))}
            </div>
          ))}
        </div>
      ) : isError ? (
        <p className="text-center secondary-font text-red-500 py-4">Failed to load parties.</p>
      ) : (
        <Table
          columns={columns}
          data={parties}
          emptyMessage="No parties available"
          rowClick={(rowIndex) => {
            const selectedParty = filteredParties[rowIndex];
            navigate(`/party/${selectedParty.id}`);
          }}
        />
      )}
    </div>
  );
};
