async function toAdmin(name) {
    await fetch("/toAdmin", {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({name: name})
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return;
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

async function toUser(name) {
    await fetch("/toUser", {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({name: name})
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return;
    })
    .catch(error => {
        console.error('Error:', error);
    });
}